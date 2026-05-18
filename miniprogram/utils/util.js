/**
 * 工具函数
 */

// 格式化日期 YYYY-MM-DD
const formatDate = (date) => {
  const year = date.getFullYear()
  const month = (date.getMonth() + 1).toString().padStart(2, '0')
  const day = date.getDate().toString().padStart(2, '0')
  return `${year}-${month}-${day}`
}

// 获取星期几
const getWeekDay = (date) => {
  const days = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
  return days[date.getDay()]
}

// 格式化时间 HH:mm
const formatTime = (date) => {
  const hours = date.getHours().toString().padStart(2, '0')
  const minutes = date.getMinutes().toString().padStart(2, '0')
  return `${hours}:${minutes}`
}

// 手机号校验
const isValidPhone = (phone) => {
  return /^1[3-9]\d{9}$/.test(phone)
}

module.exports = {
  formatDate,
  getWeekDay,
  formatTime,
  isValidPhone
}