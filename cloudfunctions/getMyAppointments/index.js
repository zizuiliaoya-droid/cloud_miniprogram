const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

async function ensureCollection(name) {
  try { await db.createCollection(name) } catch (e) { /* 已存在 */ }
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { page = 0, pageSize = 20 } = event

  try {
    await ensureCollection('appointments')
    const where = { userId: openid }

    const countRes = await db.collection('appointments').where(where).count()
    const total = countRes.total

    const listRes = await db.collection('appointments')
      .where(where)
      .orderBy('createTime', 'desc')
      .skip(page * pageSize)
      .limit(pageSize)
      .get()

    // 关联查询专家和医馆信息
    const appointments = listRes.data
    const doctorIds = [...new Set(appointments.map(a => a.doctorId))]
    const clinicIds = [...new Set(appointments.map(a => a.clinicId))]
    const patientIds = [...new Set(appointments.map(a => a.patientId))]

    let doctorMap = {}, clinicMap = {}, patientMap = {}

    if (doctorIds.length > 0) {
      const doctors = await db.collection('doctors').where({ _id: db.command.in(doctorIds) }).get()
      doctors.data.forEach(d => { doctorMap[d._id] = d })
    }
    if (clinicIds.length > 0) {
      const clinics = await db.collection('clinics').where({ _id: db.command.in(clinicIds) }).get()
      clinics.data.forEach(c => { clinicMap[c._id] = c })
    }
    if (patientIds.length > 0) {
      const patients = await db.collection('patients').where({ _id: db.command.in(patientIds) }).get()
      patients.data.forEach(p => { patientMap[p._id] = p })
    }

    const list = appointments.map(a => ({
      ...a,
      doctorName: doctorMap[a.doctorId] ? doctorMap[a.doctorId].name : '',
      doctorPhoto: doctorMap[a.doctorId] ? doctorMap[a.doctorId].photo : '',
      clinicName: clinicMap[a.clinicId] ? clinicMap[a.clinicId].name : '',
      patientName: patientMap[a.patientId] ? patientMap[a.patientId].name : ''
    }))

    return { code: 0, list, total, hasMore: (page + 1) * pageSize < total }
  } catch (err) {
    console.error('获取预约列表失败:', err)
    return { code: -1, msg: '获取预约列表失败', list: [], total: 0, hasMore: false }
  }
}