const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

async function ensureCollection(name) {
  try { await db.createCollection(name) } catch (e) { /* 已存在 */ }
}

// 是否启用真实微信支付
const ENABLE_PAYMENT = true
// 商户号（请在微信支付商户平台确认）
const SUB_MCH_ID = '1741519579'

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { doctorId, clinicId, scheduleId, patientId, symptomIds } = event
  const now = new Date()

  try {
    await ensureCollection('appointments')

    // 1. 校验号源可用性（兼容 booked/capacity 和 bookedSlots/totalSlots）
    let schedule
    try {
      const scheduleRes = await db.collection('schedules').doc(scheduleId).get()
      schedule = scheduleRes.data
    } catch (e) {
      return { code: 2, msg: '排班信息不存在，请返回重新选择时间' }
    }

    // 检查停诊状态
    if (schedule.status === 0) {
      return { code: 5, msg: '该时间段已停诊，请选择其他时间' }
    }

    const booked = schedule.bookedSlots !== undefined ? schedule.bookedSlots : (schedule.booked || 0)
    const total = schedule.totalSlots !== undefined ? schedule.totalSlots : (schedule.capacity || 1)
    if (booked >= total) {
      return { code: 1, msg: '该时间段已约满，请选择其他时间' }
    }

    // 2. 获取专家信息（挂号费）
    let doctor
    try {
      const doctorRes = await db.collection('doctors').doc(doctorId).get()
      doctor = doctorRes.data
    } catch (e) {
      return { code: 3, msg: '医生信息不存在，请返回重试' }
    }
    const fee = doctor.fee

    // 3. 创建预约记录（pending 状态，不占用号源）
    const status = ENABLE_PAYMENT ? 'pending' : 'paid'
    const appointmentRes = await db.collection('appointments').add({
      data: {
        userId: openid,
        doctorId,
        clinicId,
        patientId,
        scheduleId,
        date: schedule.date,
        timeSlot: schedule.timeSlot,
        symptomIds: symptomIds || [],
        status,
        fee,
        paymentId: '',
        createTime: now,
        updateTime: now
      }
    })
    const appointmentId = appointmentRes._id

    // 4. 仅在跳过支付（开发模式）时立即占用号源；真实支付时由 payCallback 占用
    if (!ENABLE_PAYMENT) {
      const updateData = {}
      if (schedule.bookedSlots !== undefined) {
        updateData.bookedSlots = _.inc(1)
      } else {
        updateData.booked = _.inc(1)
      }
      await db.collection('schedules').doc(scheduleId).update({ data: updateData })
    }

    // 5. 支付逻辑
    if (ENABLE_PAYMENT) {
      // 真实微信支付
      try {
        const payRes = await cloud.cloudPay.unifiedOrder({
          body: '挂号费 - ' + doctor.name,
          outTradeNo: appointmentId,
          spbillCreateIp: '127.0.0.1',
          subMchId: SUB_MCH_ID,
          totalFee: Math.round(fee * 100),
          envId: 'cloud1-6gln3lvse738d152',
          functionName: 'payCallback'
        })
        console.log('[createAppointment] 支付下单结果:', JSON.stringify(payRes))
        if (payRes.payment) {
          return { code: 0, appointmentId, payment: payRes.payment }
        } else {
          // 下单成功但没有 payment 对象
          return { code: 4, msg: '支付下单异常: ' + JSON.stringify(payRes).slice(0, 200), appointmentId }
        }
      } catch (payErr) {
        console.error('微信支付下单失败:', payErr)
        // 支付失败时，将预约状态标记为 pending，不删除预约记录
        return { code: 4, msg: '支付发起失败: ' + (payErr.errMsg || payErr.message || '请检查商户号配置'), appointmentId }
      }
    } else {
      // 开发模式：跳过支付，直接预约成功
      return { code: 0, appointmentId, skipPayment: true }
    }
  } catch (err) {
    console.error('创建预约失败:', err)
    return { code: -1, msg: '创建预约失败: ' + (err.errMsg || err.message || '未知错误') }
  }
}
