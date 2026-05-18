/**
 * 从 getSchedules/index.js 第 42 行提取的日期生成逻辑（当前有 bug 的版本）
 * 
 * 原始代码：const dateStr = current.toISOString().slice(0, 10)
 * 
 * 该函数使用 toISOString() 将 Date 对象转换为日期字符串，
 * 在非 UTC 时区下会产生日期偏移。
 */
function formatDateBuggy(date) {
  return date.toISOString().slice(0, 10)
}

/**
 * 从 getSchedules/index.js 提取的日期列表构建逻辑（当前有 bug 的版本）
 * 
 * 给定 startDate 和 endDate（YYYY-MM-DD 格式），生成日期字符串数组。
 * 使用 toISOString().slice(0, 10) 生成日期字符串。
 */
function buildDateListBuggy(startDate, endDate) {
  const dates = []
  const current = new Date(startDate)
  const end = new Date(endDate)

  while (current <= end) {
    const dateStr = current.toISOString().slice(0, 10)
    dates.push(dateStr)
    current.setDate(current.getDate() + 1)
  }

  return dates
}

/**
 * 从 getSchedules/index.js 提取的排班数据按日期分组逻辑（纯函数）
 * 
 * 将排班记录数组按 date 字段分组，并计算每个时间段的可用状态。
 * 兼容两种字段名: bookedSlots/totalSlots 和 booked/capacity
 * 
 * @param {Array} schedules - 排班记录数组，每条记录包含 { _id, date, timeSlot, booked/bookedSlots, capacity/totalSlots }
 * @returns {Object} dateMap - 以日期字符串为 key，时间段数组为 value 的映射
 */
function groupSchedulesByDate(schedules) {
  const dateMap = {}
  schedules.forEach(schedule => {
    if (!dateMap[schedule.date]) {
      dateMap[schedule.date] = []
    }
    const booked = schedule.bookedSlots !== undefined ? schedule.bookedSlots : (schedule.booked || 0)
    const total = schedule.totalSlots !== undefined ? schedule.totalSlots : (schedule.capacity || 1)
    dateMap[schedule.date].push({
      _id: schedule._id,
      timeSlot: schedule.timeSlot,
      available: booked < total
    })
  })
  return dateMap
}

/**
 * 从 getSchedules/index.js 提取的日期状态判断逻辑（纯函数）
 * 
 * 根据时间段数组判断日期的排班状态：
 * - 'none': 无排班数据（timeSlots 为空）
 * - 'available': 有可用时间段
 * - 'full': 所有时间段已满
 * 
 * @param {Array} timeSlots - 时间段数组，每个元素包含 { available: boolean }
 * @returns {string} 状态字符串 'none' | 'available' | 'full'
 */
function determineDateStatus(timeSlots) {
  if (timeSlots.length === 0) return 'none'
  const hasAvailable = timeSlots.some(s => s.available)
  return hasAvailable ? 'available' : 'full'
}

/**
 * 使用本地时间方法生成 YYYY-MM-DD 格式的日期字符串，避免 toISOString() 的时区偏移问题
 * 
 * @param {Date} date - Date 对象
 * @returns {string} YYYY-MM-DD 格式的日期字符串
 */
function formatDateLocal(date) {
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  return `${year}-${month}-${day}`
}

/**
 * 从 getSchedules/index.js 提取的完整日期列表构建逻辑（纯函数，含排班数据合并）
 * 
 * 给定 startDate、endDate 和排班数据映射，构建完整的日期列表。
 * 使用 formatDateLocal() 生成日期字符串，避免时区偏移问题。
 * 
 * @param {string} startDate - 起始日期 YYYY-MM-DD
 * @param {string} endDate - 结束日期 YYYY-MM-DD
 * @param {Object} dateMap - groupSchedulesByDate 返回的日期映射
 * @returns {Array} dates - 日期列表数组
 */
function buildDateListWithSchedules(startDate, endDate, dateMap) {
  const dates = []
  const current = new Date(startDate)
  const end = new Date(endDate)
  const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

  while (current <= end) {
    const dateStr = formatDateLocal(current)
    const timeSlots = dateMap[dateStr] || []
    const status = determineDateStatus(timeSlots)

    dates.push({
      date: dateStr,
      display: (current.getMonth() + 1).toString().padStart(2, '0') + '-' + current.getDate().toString().padStart(2, '0'),
      weekday: weekDays[current.getDay()],
      status,
      timeSlots
    })
    current.setDate(current.getDate() + 1)
  }

  return dates
}

module.exports = {
  formatDateBuggy,
  buildDateListBuggy,
  formatDateLocal,
  groupSchedulesByDate,
  determineDateStatus,
  buildDateListWithSchedules
}
