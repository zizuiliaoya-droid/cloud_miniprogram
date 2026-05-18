const api = require('../../../utils/api')

Page({
  data: {
    patients: [],
    selectMode: false,
    loading: true
  },

  onLoad: function (options) {
    this.setData({ selectMode: options.selectMode === '1' })
  },

  onShow: function () {
    this.loadPatients()
  },

  loadPatients: function () {
    api.managePatient({ action: 'list' }).then(res => {
      this.setData({ patients: res.list || [], loading: false })
    }).catch(() => {
      this.setData({ loading: false })
    })
  },

  onSelectPatient: function (e) {
    if (!this.data.selectMode) return
    const index = e.currentTarget.dataset.index
    const patient = this.data.patients[index]
    wx.setStorageSync('selectedPatient', patient)
    wx.navigateBack()
  },

  goToAdd: function () {
    wx.navigateTo({ url: '/packageA/pages/patient-edit/patient-edit' })
  },

  goToEdit: function (e) {
    const id = e.currentTarget.dataset.id
    wx.navigateTo({ url: '/packageA/pages/patient-edit/patient-edit?patientId=' + id })
  },

  onDelete: function (e) {
    const id = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name
    wx.showModal({
      title: '确认删除',
      content: '确定要删除就诊人"' + name + '"吗？',
      success: (res) => {
        if (res.confirm) {
          api.managePatient({ action: 'delete', data: { patientId: id } }).then(res => {
            if (res.code === 0) {
              wx.showToast({ title: '删除成功', icon: 'success' })
              this.loadPatients()
            } else {
              wx.showToast({ title: res.msg || '删除失败', icon: 'none' })
            }
          }).catch(() => {
            wx.showToast({ title: '删除失败，请重试', icon: 'none' })
          })
        }
      }
    })
  }
})