const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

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

// 默认时间段配置
const AM_SLOTS = ['08:00-08:30','08:30-09:00','09:00-09:30','09:30-10:00','10:00-10:30','10:30-11:00','11:00-11:30','11:30-12:00']
const PM_SLOTS = ['14:00-14:30','14:30-15:00','15:00-15:30','15:30-16:00','16:00-16:30','16:30-17:00']

/**
 * 为缺失排班的日期自动生成默认排班记录并写入数据库
 * @param {string} doctorId
 * @param {string} clinicId
 * @param {string[]} missingDates - 缺失排班的日期字符串数组 YYYY-MM-DD
 * @returns {Object} dateMap - 新生成的排班按日期分组
 */
async function autoGenerateSchedules(doctorId, clinicId, missingDates) {
  const newSchedules = []
  missingDates.forEach(dateStr => {
    const d = new Date(dateStr + 'T12:00:00')
    const dayOfWeek = d.getDay()
    const slots = dayOfWeek === 0 || dayOfWeek === 6 ? AM_SLOTS : AM_SLOTS.concat(PM_SLOTS)
    slots.forEach(slot => {
      const record = {
        doctorId, clinicId, date: dateStr, timeSlot: slot,
        capacity: 1, booked: 0, status: 1
      }
      newSchedules.push(record)
    })
  })

  // 批量写入数据库，每批 100 条
  const batchSize = 100
  const allResults = []
  for (let i = 0; i < newSchedules.length; i += batchSize) {
    const batch = newSchedules.slice(i, i + batchSize)
    const results = await Promise.all(batch.map(s => db.collection('schedules').add({ data: s })))
    allResults.push(...results)
  }

  // 构建新排班的 dateMap
  const dateMap = {}
  let idx = 0
  missingDates.forEach(dateStr => {
    const d = new Date(dateStr + 'T12:00:00')
    const dayOfWeek = d.getDay()
    const slots = dayOfWeek === 0 || dayOfWeek === 6 ? AM_SLOTS : AM_SLOTS.concat(PM_SLOTS)
    dateMap[dateStr] = slots.map((slot, j) => ({
      _id: allResults[idx + j]._id,
      timeSlot: slot,
      available: true
    }))
    idx += slots.length
  })

  return dateMap
}

exports.main = async (event, context) => {
  const { doctorId, clinicId, startDate, endDate } = event
  console.log('[getSchedules] 参数:', { doctorId, clinicId, startDate, endDate })

  try {
    // 构建查询条件
    const res = await db.collection('schedules')
      .where({
        doctorId,
        clinicId,
        date: _.gte(startDate).and(_.lte(endDate))
      })
      .orderBy('date', 'asc')
      .orderBy('timeSlot', 'asc')
      .get()

    // 按日期分组
    const dateMap = {}
    res.data.forEach(schedule => {
      if (!dateMap[schedule.date]) {
        dateMap[schedule.date] = []
      }
      const booked = schedule.bookedSlots !== undefined ? schedule.bookedSlots : (schedule.booked || 0)
      const total = schedule.totalSlots !== undefined ? schedule.totalSlots : (schedule.capacity || 1)
      // 停诊（status === 0）的时间段视为不可预约
      const isStopped = schedule.status === 0
      dateMap[schedule.date].push({
        _id: schedule._id,
        timeSlot: schedule.timeSlot,
        available: !isStopped && booked < total,
        stopped: isStopped
      })
    })

    // 找出缺失排班的日期
    const missingDates = []
    const checkCurrent = new Date(startDate)
    const checkEnd = new Date(endDate)
    while (checkCurrent <= checkEnd) {
      const dateStr = formatDateLocal(checkCurrent)
      if (!dateMap[dateStr] || dateMap[dateStr].length === 0) {
        missingDates.push(dateStr)
      }
      checkCurrent.setDate(checkCurrent.getDate() + 1)
    }

    // 自动补全缺失的排班数据
    if (missingDates.length > 0) {
      try {
        console.log('[getSchedules] 自动补全排班, doctorId:', doctorId, 'clinicId:', clinicId, 'missingDates:', missingDates)
        const newDateMap = await autoGenerateSchedules(doctorId, clinicId, missingDates)
        Object.assign(dateMap, newDateMap)
        console.log('[getSchedules] 自动补全成功, 补全了', missingDates.length, '天的排班')
      } catch (genErr) {
        // 自动补全失败不影响已有数据的返回
        console.error('[getSchedules] 自动补全排班失败:', genErr)
      }
    }

    // 构建日期列表
    const dates = []
    const current = new Date(startDate)
    const end = new Date(endDate)
    const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

    while (current <= end) {
      const dateStr = formatDateLocal(current)
      const timeSlots = dateMap[dateStr] || []
      const hasAvailable = timeSlots.some(s => s.available)

      dates.push({
        date: dateStr,
        display: (current.getMonth() + 1).toString().padStart(2, '0') + '-' + current.getDate().toString().padStart(2, '0'),
        weekday: weekDays[current.getDay()],
        status: timeSlots.length === 0 ? 'none' : (hasAvailable ? 'available' : 'full'),
        timeSlots
      })
      current.setDate(current.getDate() + 1)
    }

    return { code: 0, dates }
  } catch (err) {
    console.error('获取排班失败:', err)
    return { code: -1, msg: '获取排班失败', dates: [] }
  }
}