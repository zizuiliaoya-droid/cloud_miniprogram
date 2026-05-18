/**
 * 从 initDB/index.js 第 56 行提取的日期生成逻辑（当前有 bug 的版本）
 * 
 * 原始代码：const dateStr = date.toISOString().split('T')[0]
 * 
 * 该函数使用 toISOString() 将 Date 对象转换为日期字符串，
 * 在非 UTC 时区下会产生日期偏移。
 */
function formatDateBuggy(date) {
  return date.toISOString().split('T')[0]
}

/**
 * 从 initDB/index.js 提取的 generateSchedules 日期生成逻辑（当前有 bug 的版本）
 * 
 * 给定一个基准日期和天数偏移（1-7），生成排班日期字符串。
 * 使用 toISOString().split('T')[0] 生成日期字符串。
 */
function generateScheduleDatesBuggy(baseDate, daysCount) {
  const dates = []
  const today = new Date(baseDate)

  for (let i = 1; i <= daysCount; i++) {
    const date = new Date(today)
    date.setDate(today.getDate() + i)
    const dateStr = date.toISOString().split('T')[0]
    const dayOfWeek = date.getDay()
    dates.push({ dateStr, dayOfWeek })
  }

  return dates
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
 * 修复后的 generateSchedules 日期生成逻辑
 * 
 * 给定一个基准日期和天数偏移（1-7），生成排班日期字符串。
 * 使用 formatDateLocal() 生成日期字符串，避免时区偏移问题。
 * dayOfWeek 使用 date.getDay()（本地时间），与日期字符串保持一致。
 * 
 * @param {Date|string} baseDate - 基准日期（Date 对象或日期字符串）
 * @param {number} daysCount - 生成的天数（从基准日期的下一天开始）
 * @returns {Array<{dateStr: string, dayOfWeek: number}>} 日期和星期几的数组
 */
function generateScheduleDateFixed(baseDate, daysCount) {
  const dates = []
  const today = new Date(baseDate)

  for (let i = 1; i <= daysCount; i++) {
    const date = new Date(today)
    date.setDate(today.getDate() + i)
    const dateStr = formatDateLocal(date)
    const dayOfWeek = date.getDay()
    dates.push({ dateStr, dayOfWeek })
  }

  return dates
}

module.exports = {
  formatDateBuggy,
  generateScheduleDatesBuggy,
  formatDateLocal,
  generateScheduleDateFixed
}
