const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// 医馆数据
const clinics = [
  { name: '脉和堂中医馆（总馆）', address: '湖南省长沙市天心区沙河街124号', latitude: 28.1792, longitude: 112.9718, phone: '0731-88888888' },
  { name: '脉和堂八方中医馆', address: '湖南省长沙市岳麓区麓谷大道88号', latitude: 28.2268, longitude: 112.9388, phone: '0731-77777777' },
  { name: '脉和堂芙蓉中医馆', address: '湖南省长沙市芙蓉区五一大道100号', latitude: 28.1950, longitude: 113.0200, phone: '0731-66666666' }
]

// 病症/科室列表
const symptoms = [
  { name: '中医全科', category: '科室', sort: 1 },
  { name: '推拿针灸科', category: '科室', sort: 2 },
  { name: '脾胃科', category: '科室', sort: 3 },
  { name: '妇科', category: '科室', sort: 4 },
  { name: '骨伤科', category: '科室', sort: 5 },
  { name: '皮肤科', category: '科室', sort: 6 },
  { name: '疼痛科', category: '科室', sort: 7 },
  { name: '内科', category: '科室', sort: 8 },
  { name: '儿科', category: '科室', sort: 9 },
  { name: '心脑血管科', category: '科室', sort: 10 },
  { name: '疑难杂症科', category: '科室', sort: 11 },
  { name: '睡眠科', category: '科室', sort: 12 },
  { name: '肥胖科', category: '科室', sort: 13 },
  { name: '精神科', category: '科室', sort: 14 },
  { name: '男科', category: '科室', sort: 15 }
]

// 专家数据（测试阶段仅保留姚昌财，fee=50 用于测试微信支付）
const doctors = [
  {
    name: '姚昌财', title: '脉和堂中医馆院长',
    subtitle: '国家中医执业医师，中医全科副主任医师',
    photo: '', fee: 50,
    specialties: ['中医全科', '疼痛科', '肥胖科', '妇科', '男科', '儿科', '脾胃科', '皮肤科'],
    tags: ['中医全科', '疼痛科', '疑难杂症科'],
    description: '擅长中医全科、疼痛、减重、美颜、妇科、男科、儿科、脾胃科。姚氏三联疗法创始人，姚氏穴位靶向体系疗法创始人，X平衡体系疗法创始人。',
    brief: '湖南脉和堂中医馆院长，国家中医执业医师，中医全科副主任医师，健康中国当代名医。',
    clinicIds: [], notice: '1.具体坐诊时间请关注小程序公告。\n2.请提前预约，当日号源有限。\n3.请携带既往病历资料就诊。',
    sort: 1, status: 1
  }
]

/**
 * 使用本地时间方法生成 YYYY-MM-DD 格式的日期字符串，避免 toISOString() 的时区偏移问题
 * @param {Date} date - Date 对象
 * @returns {string} YYYY-MM-DD 格式的日期字符串
 */
function formatDateLocal(date) {
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  return `${year}-${month}-${day}`
}

// 生成排班数据（半小时一个时间段）
function generateSchedules(doctorIds, clinicIds) {
  const schedules = []
  const amSlots = ['08:00-08:30','08:30-09:00','09:00-09:30','09:30-10:00','10:00-10:30','10:30-11:00','11:00-11:30','11:30-12:00']
  const pmSlots = ['14:00-14:30','14:30-15:00','15:00-15:30','15:30-16:00','16:00-16:30','16:30-17:00']
  const today = new Date()

  doctorIds.forEach((doctorId, dIdx) => {
    const clinicId = clinicIds[dIdx % clinicIds.length]
    for (let i = 1; i <= 7; i++) {
      const date = new Date(today)
      date.setDate(today.getDate() + i)
      const dateStr = formatDateLocal(date)
      const dayOfWeek = date.getDay()
      const slots = dayOfWeek === 0 || dayOfWeek === 6 ? amSlots : amSlots.concat(pmSlots)
      slots.forEach(slot => {
        schedules.push({
          doctorId, clinicId, date: dateStr, timeSlot: slot,
          capacity: 1, booked: 0, status: 1
        })
      })
    }
  })
  return schedules
}

exports.main = async (event, context) => {
  const step = event.step || 'all'
  const results = {}

  try {
    if (step === 'all' || step === 'base') {
      // 1. 写入 clinics
      await db.collection('clinics').where({ name: db.RegExp({ regexp: '脉和堂' }) }).remove().catch(() => {})
      const clinicResults = await Promise.all(clinics.map(c => db.collection('clinics').add({ data: c })))
      const clinicIds = clinicResults.map(r => r._id)
      results.clinics = clinicIds.length

      // 2. 写入 symptoms
      await db.collection('symptoms').where({ category: db.RegExp({ regexp: '.' }) }).remove().catch(() => {})
      await Promise.all(symptoms.map(s => db.collection('symptoms').add({ data: s })))
      results.symptoms = symptoms.length

      // 3. 写入 doctors
      await db.collection('doctors').where({ status: db.command.gte(0) }).remove().catch(() => {})
      const doctorDocs = doctors.map((d, i) => ({ ...d, clinicIds: [clinicIds[i % clinicIds.length]] }))
      const doctorResults = await Promise.all(doctorDocs.map(d => db.collection('doctors').add({ data: d })))
      const doctorIds = doctorResults.map(r => r._id)
      results.doctors = doctorIds.length

      // 保存 IDs 供第二步使用
      results.clinicIds = clinicIds
      results.doctorIds = doctorIds

      if (step === 'base') {
        return { code: 0, msg: '基础数据写入成功，请用 step=schedules 写入排班', results }
      }
    }

    if (step === 'all' || step === 'schedules') {
      // 获取已有的 doctorIds 和 clinicIds
      let doctorIds, clinicIds
      if (results.doctorIds) {
        doctorIds = results.doctorIds
        clinicIds = results.clinicIds
      } else {
        const dRes = await db.collection('doctors').orderBy('sort', 'asc').get()
        doctorIds = dRes.data.map(d => d._id)
        const cRes = await db.collection('clinics').get()
        clinicIds = cRes.data.map(c => c._id)
      }

      // 4. 写入 schedules
      await db.collection('schedules').where({ status: db.command.gte(0) }).remove().catch(() => {})
      const schedules = generateSchedules(doctorIds, clinicIds)
      // 并行写入，每批 100 条
      const batchSize = 100
      for (let i = 0; i < schedules.length; i += batchSize) {
        await Promise.all(schedules.slice(i, i + batchSize).map(s => db.collection('schedules').add({ data: s })))
      }
      results.schedules = schedules.length
    }

    return { code: 0, msg: '数据库初始化成功', results }
  } catch (err) {
    console.error('初始化失败:', err)
    return { code: -1, msg: '初始化失败: ' + err.message, results }
  }
}
