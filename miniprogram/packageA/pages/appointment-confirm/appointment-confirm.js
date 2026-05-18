const api = require('../../../utils/api')

Page({
  data: {
    doctor: null,
    clinic: null,
    date: '',
    timeSlot: '',
    scheduleId: '',
    selectedPatient: null,
    selectedSymptoms: [],
    symptomNames: '',
    loading: true,
    loadFailed: false,
    submitting: false
  },

  onLoad: function (options) {
    this.doctorId = options.doctorId
    this.clinicId = options.clinicId
    this.setData({
      scheduleId: options.scheduleId,
      date: options.date,
      timeSlot: options.timeSlot
    })
    this.loadInfo()
  },

  onShow: function () {
    const selectedPatient = wx.getStorageSync('selectedPatient')
    if (selectedPatient) {
      this.setData({ selectedPatient })
      wx.removeStorageSync('selectedPatient')
    }
    const selectedSymptoms = wx.getStorageSync('selectedSymptoms')
    if (selectedSymptoms && selectedSymptoms.length > 0) {
      this.setData({
        selectedSymptoms,
        symptomNames: selectedSymptoms.map(s => s.name).join('、')
      })
      wx.removeStorageSync('selectedSymptoms')
    }
  },

  loadInfo: function () {
    this.setData({ loading: true, loadFailed: false })
    api.getDoctorDetail({ doctorId: this.doctorId }).then(res => {
      const clinic = res.clinics.find(c => c._id === this.clinicId) || res.clinics[0]
      this.setData({ doctor: res.doctor, clinic, loading: false })
    }).catch(err => {
      console.error('[appointment-confirm loadInfo] 失败:', err)
      this.setData({ loading: false, loadFailed: true })
    })
  },

  retryLoadInfo: function () {
    this.loadInfo()
  },

  selectPatient: function () {
    wx.navigateTo({ url: '/packageA/pages/patient-manage/patient-manage?selectMode=1' })
  },

  selectSymptom: function () {
    wx.navigateTo({ url: '/packageA/pages/symptom-select/symptom-select' })
  },

  openNavigation: function () {
    const clinic = this.data.clinic
    if (!clinic || !clinic.latitude) return
    wx.openLocation({
      latitude: clinic.latitude,
      longitude: clinic.longitude,
      name: clinic.name,
      address: clinic.address
    })
  },

  onSubmit: function () {
    if (this.data.submitting) return
    if (!this.data.selectedPatient) {
      wx.showToast({ title: '请选择就诊人', icon: 'none' })
      return
    }
    if (this.data.selectedSymptoms.length === 0) {
      wx.showToast({ title: '请选择病症', icon: 'none' })
      return
    }

    this.setData({ submitting: true })
    wx.showLoading({ title: '提交中...' })

    api.createAppointment({
      doctorId: this.doctorId,
      clinicId: this.clinicId,
      scheduleId: this.data.scheduleId,
      patientId: this.data.selectedPatient._id,
      symptomIds: this.data.selectedSymptoms.map(s => s._id)
    }).then(res => {
      wx.hideLoading()
      this.setData({ submitting: false })

      if (res.code !== 0) {
        wx.showModal({
          title: '预约失败',
          content: res.msg || '未知错误',
          showCancel: false
        })
        return
      }

      // 开发模式：跳过支付直接成功
      if (res.skipPayment) {
        wx.showToast({ title: '预约成功', icon: 'success' })
        setTimeout(() => {
          wx.navigateBack({ delta: 2 })
        }, 1500)
        return
      }

      // 调起微信支付
      var payment = res.payment
      if (!payment || !payment.timeStamp) {
        wx.showModal({
          title: '支付异常',
          content: '支付信息获取失败，预约已创建但未支付。请到"我的预约"中重新支付。',
          showCancel: false
        })
        return
      }
      wx.requestPayment({
        timeStamp: payment.timeStamp,
        nonceStr: payment.nonceStr,
        package: payment.package,
        signType: payment.signType || 'MD5',
        paySign: payment.paySign,
        success: function () {
          wx.showToast({ title: '支付成功', icon: 'success' })
          setTimeout(function () {
            wx.navigateBack({ delta: 2 })
          }, 1500)
        },
        fail: function () {
          wx.showToast({ title: '支付取消', icon: 'none' })
        }
      })
    }).catch(err => {
      wx.hideLoading()
      this.setData({ submitting: false })
      console.error('[createAppointment] 调用失败:', err)
      const errMsg = (err && err.msg) || (err && err.errMsg) || (err && err.message) || '网络错误'
      wx.showModal({
        title: '预约失败',
        content: errMsg,
        showCancel: false
      })
    })
  },

  onCancel: function () {
    wx.navigateBack()
  }
})
