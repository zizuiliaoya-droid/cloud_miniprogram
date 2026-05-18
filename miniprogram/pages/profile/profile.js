const app = getApp()

Page({
  data: {
    isLogin: false,
    userInfo: null,
    showProfileEditor: false,
    tempAvatarUrl: '',
    tempNickName: ''
  },

  onShow: function () {
    this.checkLogin()
  },

  checkLogin: function () {
    const userInfo = app.globalData.userInfo
    if (userInfo && userInfo.openid) {
      this.setData({
        isLogin: true,
        userInfo: userInfo
      })
    }
  },

  onLogin: function () {
    console.log('onLogin triggered, globalData:', app.globalData)
    const userInfo = app.globalData.userInfo
    if (userInfo && userInfo.openid) {
      // 已有 openid，直接进入编辑模式
      this.setData({ showProfileEditor: true })
    } else {
      // 先调用云函数获取 openid
      wx.showLoading({ title: '登录中...' })
      wx.cloud.callFunction({ name: 'login' }).then(res => {
        wx.hideLoading()
        console.log('login result:', res.result)
        if (res.result && res.result.code === 0 && res.result.openid) {
          app.globalData.userInfo = res.result
          app.globalData.isLogin = true
          wx.setStorageSync('userInfo', res.result)
          if (res.result.nickName) {
            this.setData({ isLogin: true, userInfo: res.result })
          } else {
            this.setData({
              isLogin: true,
              userInfo: res.result,
              showProfileEditor: true
            })
          }
        } else {
          var msg = (res.result && res.result.msg) || '登录失败'
          console.error('login error:', msg)
          wx.showToast({ title: msg, icon: 'none' })
        }
      }).catch(err => {
        wx.hideLoading()
        console.error('login failed:', err)
        wx.showToast({ title: '登录失败，请重试', icon: 'none' })
      })
    }
  },

  onChooseAvatar: function (e) {
    console.log('chooseAvatar:', e.detail.avatarUrl)
    this.setData({ tempAvatarUrl: e.detail.avatarUrl })
  },

  onNicknameInput: function (e) {
    this.setData({ tempNickName: e.detail.value })
  },

  onConfirmProfile: function () {
    var tempAvatarUrl = this.data.tempAvatarUrl
    var tempNickName = this.data.tempNickName
    if (!tempNickName) {
      wx.showToast({ title: '请输入昵称', icon: 'none' })
      return
    }
    if (!tempAvatarUrl) {
      wx.showToast({ title: '请选择头像', icon: 'none' })
      return
    }

    wx.showLoading({ title: '保存中...' })
    var self = this
    var openid = app.globalData.userInfo.openid

    // 上传头像到云存储
    var cloudPath = 'avatars/' + openid + '_' + Date.now() + '.jpg'
    wx.cloud.uploadFile({
      cloudPath: cloudPath,
      filePath: tempAvatarUrl,
      success: function (uploadRes) {
        var avatarUrl = uploadRes.fileID
        // 更新数据库
        wx.cloud.callFunction({
          name: 'login',
          data: { action: 'updateProfile', nickName: tempNickName, avatarUrl: avatarUrl },
          success: function () {
            var userInfo = {
              openid: openid,
              nickName: tempNickName,
              avatarUrl: avatarUrl
            }
            app.globalData.userInfo = userInfo
            app.globalData.isLogin = true
            wx.setStorageSync('userInfo', userInfo)
            self.setData({
              isLogin: true,
              userInfo: userInfo,
              showProfileEditor: false
            })
            wx.hideLoading()
            wx.showToast({ title: '保存成功', icon: 'success' })
          },
          fail: function () {
            wx.hideLoading()
            wx.showToast({ title: '保存失败，请重试', icon: 'none' })
          }
        })
      },
      fail: function () {
        wx.hideLoading()
        wx.showToast({ title: '上传头像失败', icon: 'none' })
      }
    })
  },

  goToAppointments: function () {
    wx.navigateTo({ url: '/packageA/pages/my-appointments/my-appointments' })
  },

  goToPatients: function () {
    wx.navigateTo({ url: '/packageA/pages/patient-manage/patient-manage' })
  },

  onShareAppMessage: function () {
    return {
      title: '长沙脉和堂中医馆 — 在线预约挂号',
      path: '/pages/index/index'
    }
  }
})
