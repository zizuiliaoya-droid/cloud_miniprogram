const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

// 微信支付回调云函数
exports.main = async (event, context) => {
  const { outTradeNo, resultCode, transactionId } = event

  if (resultCode !== 'SUCCESS') {
    return { errcode: 0 }
  }

  try {
    const appointmentId = outTradeNo

    // 1. 查询预约记录
    const appointmentRes = await db.collection('appointments').doc(appointmentId).get()
    const appointment = appointmentRes.data

    // 已经处理过的回调，幂等返回
    if (appointment.status === 'paid') {
      return { errcode: 0 }
    }

    // 2. 校验号源是否还有可用（防止超卖）
    const scheduleRes = await db.collection('schedules').doc(appointment.scheduleId).get()
    const schedule = scheduleRes.data
    const booked = schedule.bookedSlots !== undefined ? schedule.bookedSlots : (schedule.booked || 0)
    const total = schedule.totalSlots !== undefined ? schedule.totalSlots : (schedule.capacity || 1)

    if (booked >= total || schedule.status === 0) {
      // 号源已满或已停诊，标记预约为待退款（人工审核后退款）
      await db.collection('appointments').doc(appointmentId).update({
        data: {
          status: 'refund_pending',
          paymentId: transactionId || '',
          refundReason: schedule.status === 0 ? '该时间段已停诊' : '该时间段已约满',
          refundRequestTime: new Date(),
          updateTime: new Date()
        }
      })
      console.error('[payCallback] 号源不可用，预约转为待退款:', appointmentId)
      return { errcode: 0 }
    }

    // 3. 占用号源
    const updateData = {}
    if (schedule.bookedSlots !== undefined) {
      updateData.bookedSlots = _.inc(1)
    } else {
      updateData.booked = _.inc(1)
    }
    await db.collection('schedules').doc(appointment.scheduleId).update({ data: updateData })

    // 4. 更新预约状态为已支付
    await db.collection('appointments').doc(appointmentId).update({
      data: {
        status: 'paid',
        paymentId: transactionId || '',
        updateTime: new Date()
      }
    })

    return { errcode: 0 }
  } catch (err) {
    console.error('支付回调处理失败:', err)
    return { errcode: -1 }
  }
}
