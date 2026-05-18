const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command
const crypto = require('crypto')

// 管理员账号（密码用 SHA256 存储，这里是明文，部署后建议改为哈希值）
const ADMINS = {
  'admin': 'Mahetang@2024',
  'mahetang': 'Mahetang@2024'
}

// 简单 token（生产环境建议用 JWT）
const TOKEN_SECRET = 'mht_admin_2024_secret'
function makeToken(username) {
  const payload = username + ':' + Date.now()
  return Buffer.from(payload).toString('base64')
}
function verifyToken(token) {
  try {
    const payload = Buffer.from(token, 'base64').toString()
    const [username, ts] = payload.split(':')
    // token 有效期 24 小时
    if (Date.now() - parseInt(ts) > 24 * 60 * 60 * 1000) return null
    if (!ADMINS[username]) return null
    return username
  } catch { return null }
}

exports.main = async (event, context) => {
  const { action, token, data = {} } = event

  // ===== 登录 =====
  if (action === 'login') {
    const { username, password } = data
    if (ADMINS[username] && ADMINS[username] === password) {
      return { code: 0, token: makeToken(username), username }
    }
    return { code: 1, msg: '用户名或密码错误' }
  }

  // ===== 验证 token =====
  const username = verifyToken(token)
  if (!username) return { code: 401, msg: '未登录或登录已过期' }

  try {
    switch (action) {

      // ===== 概览统计 =====
      case 'getStats': {
        const today = new Date().toISOString().split('T')[0]
        const [doctors, clinics, appts, todayAppts] = await Promise.all([
          db.collection('doctors').count(),
          db.collection('clinics').count(),
          db.collection('appointments').count(),
          db.collection('appointments').where({ date: today }).count()
        ])
        return { code: 0, data: {
          doctors: doctors.total,
          clinics: clinics.total,
          totalAppts: appts.total,
          todayAppts: todayAppts.total
        }}
      }

      // ===== 今日预约列表 =====
      case 'getTodayAppts': {
        const today = new Date().toISOString().split('T')[0]
        const res = await db.collection('appointments').where({ date: today }).orderBy('timeSlot', 'asc').limit(100).get()
        const appts = res.data
        const doctorIds = [...new Set(appts.map(a => a.doctorId).filter(Boolean))]
        const patientIds = [...new Set(appts.map(a => a.patientId).filter(Boolean))]
        let dMap = {}, pMap = {}
        if (doctorIds.length) {
          const dr = await db.collection('doctors').where({ _id: _.in(doctorIds) }).get()
          dr.data.forEach(d => dMap[d._id] = d.name)
        }
        if (patientIds.length) {
          const pr = await db.collection('patients').where({ _id: _.in(patientIds) }).get()
          pr.data.forEach(p => pMap[p._id] = { name: p.name, phone: p.phone })
        }
        return { code: 0, data: appts.map(a => ({
          ...a,
          doctorName: dMap[a.doctorId] || '',
          patientName: (pMap[a.patientId] && pMap[a.patientId].name) || '',
          patientPhone: (pMap[a.patientId] && pMap[a.patientId].phone) || ''
        })) }
      }

      // ===== 医生管理 =====
      case 'getDoctors': {
        const res = await db.collection('doctors').orderBy('sort', 'asc').limit(50).get()
        return { code: 0, data: res.data }
      }
      case 'updateDoctor': {
        const { id, _id, _openid, ...fields } = data
        await db.collection('doctors').doc(id).update({ data: { ...fields, updateTime: new Date() } })
        return { code: 0, msg: '保存成功' }
      }
      case 'addDoctor': {
        const res = await db.collection('doctors').add({ data: { ...data, createTime: new Date(), updateTime: new Date() } })
        return { code: 0, id: res._id }
      }
      case 'deleteDoctor': {
        await db.collection('doctors').doc(data.id).remove()
        return { code: 0, msg: '删除成功' }
      }

      // ===== 门店管理 =====
      case 'getClinics': {
        const res = await db.collection('clinics').limit(20).get()
        return { code: 0, data: res.data }
      }
      case 'updateClinic': {
        const { id, _id, _openid, ...fields } = data
        await db.collection('clinics').doc(id).update({ data: fields })
        return { code: 0, msg: '保存成功' }
      }
      case 'addClinic': {
        const res = await db.collection('clinics').add({ data })
        return { code: 0, id: res._id }
      }
      case 'deleteClinic': {
        await db.collection('clinics').doc(data.id).remove()
        return { code: 0, msg: '删除成功' }
      }

      // ===== 科室管理 =====
      case 'getSymptoms': {
        const res = await db.collection('symptoms').orderBy('sort', 'asc').limit(50).get()
        return { code: 0, data: res.data }
      }
      case 'updateSymptom': {
        const { id, _id, _openid, ...fields } = data
        await db.collection('symptoms').doc(id).update({ data: fields })
        return { code: 0, msg: '保存成功' }
      }
      case 'addSymptom': {
        const res = await db.collection('symptoms').add({ data })
        return { code: 0, id: res._id }
      }
      case 'deleteSymptom': {
        await db.collection('symptoms').doc(data.id).remove()
        return { code: 0, msg: '删除成功' }
      }

      // ===== 轮播图管理 =====
      case 'getBanners': {
        const res = await db.collection('banners').orderBy('sort', 'asc').limit(20).get()
        return { code: 0, data: res.data }
      }
      case 'updateBanner': {
        const { id, _id, _openid, ...fields } = data
        await db.collection('banners').doc(id).update({ data: fields })
        return { code: 0, msg: '保存成功' }
      }
      case 'addBanner': {
        const res = await db.collection('banners').add({ data: { ...data, createTime: new Date() } })
        return { code: 0, id: res._id }
      }
      case 'deleteBanner': {
        await db.collection('banners').doc(data.id).remove()
        return { code: 0, msg: '删除成功' }
      }

      // ===== 排班管理 =====
      case 'getSchedules': {
        const { doctorId, date } = data
        const where = {}
        if (doctorId) where.doctorId = doctorId
        if (date) where.date = date
        const res = await db.collection('schedules').where(where).orderBy('timeSlot', 'asc').limit(200).get()
        return { code: 0, data: res.data }
      }
      case 'updateScheduleStatus': {
        // 修改某个时间段状态：status 1=可预约 0=停诊，或 booked=capacity 表示已满
        const { id, status, booked } = data
        const updateData = {}
        if (status !== undefined) updateData.status = status
        if (booked !== undefined) updateData.booked = booked
        await db.collection('schedules').doc(id).update({ data: updateData })
        return { code: 0, msg: '更新成功' }
      }
      case 'batchUpdateSchedules': {
        // 批量更新某医生某天的排班状态
        const { doctorId, date, status } = data
        await db.collection('schedules').where({ doctorId, date }).update({ data: { status } })
        return { code: 0, msg: '批量更新成功' }
      }

      // ===== 预约记录 =====
      case 'getAppointments': {
        const { date, status: apptStatus, page = 0, pageSize = 20 } = data
        const where = {}
        if (date) where.date = date
        if (apptStatus) where.status = apptStatus
        const countRes = await db.collection('appointments').where(where).count()
        const listRes = await db.collection('appointments').where(where)
          .orderBy('createTime', 'desc').skip(page * pageSize).limit(pageSize).get()
        const appts = listRes.data
        const doctorIds = [...new Set(appts.map(a => a.doctorId).filter(Boolean))]
        const patientIds = [...new Set(appts.map(a => a.patientId).filter(Boolean))]
        const clinicIds = [...new Set(appts.map(a => a.clinicId).filter(Boolean))]
        let dMap = {}, pMap = {}, cMap = {}
        if (doctorIds.length) {
          const dr = await db.collection('doctors').where({ _id: _.in(doctorIds) }).get()
          dr.data.forEach(d => dMap[d._id] = d.name)
        }
        if (patientIds.length) {
          const pr = await db.collection('patients').where({ _id: _.in(patientIds) }).get()
          pr.data.forEach(p => pMap[p._id] = { name: p.name, phone: p.phone })
        }
        if (clinicIds.length) {
          const cr = await db.collection('clinics').where({ _id: _.in(clinicIds) }).get()
          cr.data.forEach(c => cMap[c._id] = c.name)
        }
        return {
          code: 0,
          total: countRes.total,
          data: appts.map(a => ({
            ...a,
            doctorName: dMap[a.doctorId] || '',
            patientName: (pMap[a.patientId] && pMap[a.patientId].name) || '',
            patientPhone: (pMap[a.patientId] && pMap[a.patientId].phone) || '',
            clinicName: cMap[a.clinicId] || ''
          }))
        }
      }
      case 'cancelAppointment': {
        await db.collection('appointments').doc(data.id).update({ data: { status: 'cancelled', updateTime: new Date() } })
        // 释放号源
        if (data.scheduleId) {
          await db.collection('schedules').doc(data.scheduleId).update({ data: { booked: _.inc(-1) } })
        }
        return { code: 0, msg: '已取消' }
      }

      // ===== 退款审核 =====
      case 'getRefundRequests': {
        const { page = 0, pageSize = 20 } = data
        const where = { status: 'refund_pending' }
        const countRes = await db.collection('appointments').where(where).count()
        const listRes = await db.collection('appointments').where(where)
          .orderBy('refundRequestTime', 'desc').skip(page * pageSize).limit(pageSize).get()
        const appts = listRes.data
        const doctorIds = [...new Set(appts.map(a => a.doctorId).filter(Boolean))]
        const patientIds = [...new Set(appts.map(a => a.patientId).filter(Boolean))]
        let dMap = {}, pMap = {}
        if (doctorIds.length) {
          const dr = await db.collection('doctors').where({ _id: _.in(doctorIds) }).get()
          dr.data.forEach(d => dMap[d._id] = d.name)
        }
        if (patientIds.length) {
          const pr = await db.collection('patients').where({ _id: _.in(patientIds) }).get()
          pr.data.forEach(p => pMap[p._id] = { name: p.name, phone: p.phone })
        }
        return {
          code: 0,
          total: countRes.total,
          data: appts.map(a => ({
            ...a,
            doctorName: dMap[a.doctorId] || '',
            patientName: (pMap[a.patientId] && pMap[a.patientId].name) || '',
            patientPhone: (pMap[a.patientId] && pMap[a.patientId].phone) || ''
          }))
        }
      }

      // 批准退款 — 调用微信支付退款，释放号源（如已占用）
      case 'approveRefund': {
        const { id } = data
        const apptRes = await db.collection('appointments').doc(id).get()
        const appt = apptRes.data
        if (appt.status !== 'refund_pending') {
          return { code: 1, msg: '该预约不在待退款状态' }
        }
        // 调用微信退款
        try {
          await cloud.cloudPay.refund({
            subMchId: '1741519579',
            outTradeNo: id,
            outRefundNo: 'refund_' + id + '_' + Date.now(),
            totalFee: Math.round((appt.fee || 0) * 100),
            refundFee: Math.round((appt.fee || 0) * 100),
            envId: 'cloud1-6gln3lvse738d152'
          })
        } catch (refundErr) {
          console.error('微信退款失败:', refundErr)
          return { code: 2, msg: '退款发起失败: ' + (refundErr.errMsg || refundErr.message || '未知错误') }
        }

        // 更新预约状态为已退款
        await db.collection('appointments').doc(id).update({
          data: {
            status: 'refunded',
            refundApprovedBy: username,
            refundApprovedTime: new Date(),
            updateTime: new Date()
          }
        })

        // 如果号源已被占用（之前是 paid 状态），需要释放
        if (appt.scheduleId) {
          try {
            const schRes = await db.collection('schedules').doc(appt.scheduleId).get()
            const sch = schRes.data
            const bookedField = sch.bookedSlots !== undefined ? 'bookedSlots' : 'booked'
            const bookedVal = sch[bookedField] || 0
            if (bookedVal > 0) {
              await db.collection('schedules').doc(appt.scheduleId).update({
                data: { [bookedField]: _.inc(-1) }
              })
            }
          } catch (e) { /* 排班可能已被删除，忽略 */ }
        }

        return { code: 0, msg: '退款已批准并发起，款项将原路返回' }
      }

      // 拒绝退款 — 恢复预约为 paid 状态
      case 'rejectRefund': {
        const { id, rejectReason } = data
        const apptRes = await db.collection('appointments').doc(id).get()
        const appt = apptRes.data
        if (appt.status !== 'refund_pending') {
          return { code: 1, msg: '该预约不在待退款状态' }
        }
        await db.collection('appointments').doc(id).update({
          data: {
            status: 'paid',
            refundRejectedBy: username,
            refundRejectedTime: new Date(),
            refundRejectReason: rejectReason || '',
            updateTime: new Date()
          }
        })
        return { code: 0, msg: '已拒绝退款申请' }
      }

      // ===== 图片上传 =====
      case 'uploadImage': {
        const { fileName, base64 } = data
        const buffer = Buffer.from(base64, 'base64')
        const ext = fileName.split('.').pop() || 'jpg'
        const cloudPath = 'doctors/' + Date.now() + '_' + Math.random().toString(36).slice(2, 8) + '.' + ext
        const uploadRes = await cloud.uploadFile({
          cloudPath,
          fileContent: buffer
        })
        return { code: 0, fileID: uploadRes.fileID }
      }

      default:
        return { code: -1, msg: '未知操作: ' + action }
    }
  } catch (err) {
    console.error('adminAPI error:', action, err)
    return { code: -1, msg: '操作失败: ' + err.message }
  }
}
