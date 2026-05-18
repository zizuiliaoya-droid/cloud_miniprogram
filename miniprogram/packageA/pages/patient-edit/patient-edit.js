const api = require('../../../utils/api')
const util = require('../../../utils/util')

Page({
  data: {
    patientId: '',
    name: '',
    phone: '',
    isEdit: false
  },

  onLoad: function (options) {
    if (options.patientId) {
      this.setData({ patientId: options.patientId, isEdit: true })
      this.loadPatient(options.patientId)
    }
  },

  loadPatient: function (patientId) {
    api.managePatient({ action: 'list' }).then(res => {
      const patient = (res.list || []).find(p => p._id === patientId)
      if (patient) {
        this.setData({ name: patient.name, phone: patient.phone })
      }
    })
  },

  onNameInput: function (e) {
    this.setData({ name: e.detail.value })
  },

  onPhoneInput: function (e) {
    this.setData({ phone: e.detail.value })
  },

  onSave: function () {
    const { name, phone } = this.data
    if (!name.trim()) {
      wx.showToast({ title: '请输入姓名', icon: 'none' })
      return
    }
    if (!util.isValidPhone(phone)) {
      wx.showToast({ title: '请输入正确的手机号', icon: 'none' })
      return
    }

    wx.showLoading({ title: '保存中...' })
    const action = this.data.isEdit ? 'update' : 'add'
    const data = this.data.isEdit
      ? { patientId: this.data.patientId, name: name.trim(), phone }
      : { name: name.trim(), phone }

    api.managePatient({ action, data }).then(res => {
      wx.hideLoading()
      if (res.code === 0) {
        wx.showToast({ title: '保存成功', icon: 'success' })
        setTimeout(() => wx.navigateBack(), 1000)
      } else {
        wx.showToast({ title: res.msg || '保存失败', icon: 'none' })
      }
    }).catch(() => {
      wx.hideLoading()
      wx.showToast({ title: '保存失败', icon: 'none' })
    })
  }
})