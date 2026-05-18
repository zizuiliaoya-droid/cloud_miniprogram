const api = require('../../../utils/api')

Page({
  data: {
    appointments: [],
    loading: true,
    page: 0,
    hasMore: true
  },

  onShow: function () {
    this.setData({ page: 0, appointments: [], hasMore: true })
    this.loadAppointments()
  },

  onReachBottom: function () {
    if (this.data.hasMore && !this.data.loading) {
      this.loadAppointments()
    }
  },

  loadAppointments: function () {
    this.setData({ loading: true })
    api.getMyAppointments({ page: this.data.page, pageSize: 20 }).then(res => {
      const newList = this.data.page === 0 ? res.list : this.data.appointments.concat(res.list)
      this.setData({
        appointments: newList,
        hasMore: res.hasMore,
        page: this.data.page + 1,
        loading: false
      })
    }).catch(() => {
      this.setData({ loading: false })
    })
  },

  onCancel: function (e) {
    var id = e.currentTarget.dataset.id
    var self = this
    wx.showModal({
      title: '申请退款',
      content: '退款申请提交后需医馆审核（1-3个工作日），审核通过后款项将原路返回。是否继续？',
      confirmText: '提交申请',
      success: function (res) {
        if (res.confirm) {
          wx.showLoading({ title: '提交中...' })
          api.cancelAppointment({ appointmentId: id, reason: '用户申请取消预约' }).then(function (res) {
            wx.hideLoading()
            if (res.code === 0) {
              wx.showModal({
                title: '提交成功',
                content: res.msg || '退款申请已提交，等待审核',
                showCancel: false
              })
              self.setData({ page: 0, appointments: [], hasMore: true })
              self.loadAppointments()
            } else {
              wx.showModal({
                title: '提交失败',
                content: res.msg || '操作失败',
                showCancel: false
              })
            }
          }).catch(function () {
            wx.hideLoading()
            wx.showToast({ title: '网络错误，请重试', icon: 'none' })
          })
        }
      }
    })
  },

  onDelete: function (e) {
    var id = e.currentTarget.dataset.id
    var self = this
    wx.showModal({
      title: '确认删除',
      content: '确定要删除此未支付的预约吗？',
      success: function (res) {
        if (res.confirm) {
          wx.showLoading({ title: '删除中...' })
          api.cancelAppointment({ appointmentId: id }).then(function (res) {
            wx.hideLoading()
            wx.showToast({ title: '已删除', icon: 'success' })
            self.setData({ page: 0, appointments: [], hasMore: true })
            self.loadAppointments()
          }).catch(function () {
            wx.hideLoading()
            wx.showToast({ title: '删除失败', icon: 'none' })
          })
        }
      }
    })
  },

  getStatusText: function (status) {
    const map = { pending: '待支付', paid: '待就诊', completed: '已完成', cancelled: '已取消', refund_pending: '退款审核中', refunded: '已退款' }
    return map[status] || status
  }
})