const { formatDate } = require('./utils/util')

App({
  onLaunch: function () {
    if (!wx.cloud) {
      console.error('请使用 2.2.3 或以上的基础库以使用云能力')
    } else {
      wx.cloud.init({
        env: 'cloud1-6gln3lvse738d152',
        traceUser: true
      })
    }
    this.autoLogin()
  },

  globalData: {
    userInfo: null,
    isLogin: false,
    clinics: [],
    symptoms: [],
    clinicsExpire: 0,
    symptomsExpire: 0
  },

  // 静默登录
  autoLogin: function () {
    const userInfo = wx.getStorageSync('userInfo')
    if (userInfo && userInfo.openid) {
      this.globalData.userInfo = userInfo
      this.globalData.isLogin = true
      return
    }
    wx.cloud.callFunction({
      name: 'login'
    }).then(res => {
      if (res.result && res.result.openid) {
        this.globalData.userInfo = res.result
        this.globalData.isLogin = true
        wx.setStorageSync('userInfo', res.result)
      }
    }).catch(err => {
      console.error('登录失败', err)
    })
  },

  // 获取医馆列表（带缓存）
  getClinics: function () {
    const now = Date.now()
    if (this.globalData.clinics.length > 0 && now < this.globalData.clinicsExpire) {
      return Promise.resolve(this.globalData.clinics)
    }
    return wx.cloud.callFunction({
      name: 'getClinics'
    }).then(res => {
      const list = res.result.list || []
      this.globalData.clinics = list
      this.globalData.clinicsExpire = now + 30 * 60 * 1000
      return list
    }).catch(err => {
      console.error('获取医馆列表失败', err)
      return this.globalData.clinics || []
    })
  },

  // 获取病症列表（带缓存）
  getSymptoms: function () {
    const now = Date.now()
    if (this.globalData.symptoms.length > 0 && now < this.globalData.symptomsExpire) {
      return Promise.resolve(this.globalData.symptoms)
    }
    return wx.cloud.callFunction({
      name: 'getSymptoms'
    }).then(res => {
      const list = res.result.list || []
      this.globalData.symptoms = list
      this.globalData.symptomsExpire = now + 30 * 60 * 1000
      return list
    }).catch(err => {
      console.error('获取病症列表失败', err)
      return this.globalData.symptoms || []
    })
  }
})