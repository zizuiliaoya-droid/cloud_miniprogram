/**
 * 云函数调用封装
 */
const callFunction = (name, data = {}) => {
  return wx.cloud.callFunction({
    name,
    data
  }).then(res => {
    if (res.result.code && res.result.code !== 0) {
      return Promise.reject(res.result)
    }
    return res.result
  }).catch(err => {
    console.error(`云函数[${name}]调用失败:`, err)
    wx.showToast({
      title: '网络请求失败，请重试',
      icon: 'none'
    })
    return Promise.reject(err)
  })
}

module.exports = {
  // 用户服务
  login: () => callFunction('login'),

  // 基础数据
  getClinics: () => callFunction('getClinics'),
  getSymptoms: () => callFunction('getSymptoms'),
  getBanners: () => callFunction('getBanners'),

  // 专家服务（Unit 2 实现）
  getDoctors: (data) => callFunction('getDoctors', data),
  getDoctorDetail: (data) => callFunction('getDoctorDetail', data),
  getSchedules: (data) => callFunction('getSchedules', data),

  // 预约服务（Unit 3 实现）
  createAppointment: (data) => callFunction('createAppointment', data),
  cancelAppointment: (data) => callFunction('cancelAppointment', data),
  getMyAppointments: (data) => callFunction('getMyAppointments', data),

  // 就诊人服务（Unit 3 实现）
  managePatient: (data) => callFunction('managePatient', data)
}