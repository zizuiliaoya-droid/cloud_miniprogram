const app = getApp()
const api = require('../../utils/api')

Page({
  data: {
    banners: [],
    doctors: [],
    clinics: [],
    symptoms: [],
    activeTab: 'doctor',
    keyword: '',
    selectedClinicId: '',
    selectedSymptomTag: '',
    page: 0,
    pageSize: 10,
    hasMore: true,
    loading: false,
    showClinicPicker: false,
    showSymptomPicker: false
  },

  onLoad: function () {
    this.loadBanners()
    this.loadFilters()
    this.loadDoctors()
  },

  onPullDownRefresh: function () {
    this.setData({ page: 0, doctors: [], hasMore: true })
    this.loadDoctors().then(() => wx.stopPullDownRefresh())
  },

  onReachBottom: function () {
    if (this.data.hasMore && !this.data.loading) {
      this.loadDoctors()
    }
  },

  loadBanners: function () {
    api.getBanners().then(res => {
      this.setData({ banners: res.list || [] })
    }).catch(() => {
      this.setData({ banners: [] })
    })
  },

  loadFilters: function () {
    app.getClinics().then(list => this.setData({ clinics: list })).catch(() => {})
    app.getSymptoms().then(list => this.setData({ symptoms: list })).catch(() => {})
  },

  loadDoctors: function () {
    if (this.data.loading) return Promise.resolve()
    this.setData({ loading: true })

    return api.getDoctors({
      keyword: this.data.keyword,
      clinicId: this.data.selectedClinicId,
      symptomTag: this.data.selectedSymptomTag,
      page: this.data.page,
      pageSize: this.data.pageSize
    }).then(res => {
      const newList = this.data.page === 0 ? res.list : this.data.doctors.concat(res.list)
      this.setData({
        doctors: newList,
        hasMore: res.hasMore,
        page: this.data.page + 1,
        loading: false
      })
    }).catch(() => {
      this.setData({ loading: false })
    })
  },

  onTabChange: function (e) {
    this.setData({ activeTab: e.currentTarget.dataset.tab })
  },

  onSearchInput: function (e) {
    this.setData({ keyword: e.detail.value })
  },

  onSearch: function () {
    this.setData({ page: 0, doctors: [], hasMore: true })
    this.loadDoctors()
  },

  toggleClinicPicker: function () {
    this.setData({ showClinicPicker: !this.data.showClinicPicker, showSymptomPicker: false })
  },

  toggleSymptomPicker: function () {
    this.setData({ showSymptomPicker: !this.data.showSymptomPicker, showClinicPicker: false })
  },

  onSelectClinic: function (e) {
    const clinicId = e.currentTarget.dataset.id || ''
    this.setData({
      selectedClinicId: clinicId,
      showClinicPicker: false,
      page: 0, doctors: [], hasMore: true
    })
    this.loadDoctors()
  },

  onSelectSymptom: function (e) {
    const tag = e.currentTarget.dataset.tag || ''
    this.setData({
      selectedSymptomTag: tag,
      showSymptomPicker: false,
      page: 0, doctors: [], hasMore: true
    })
    this.loadDoctors()
  },

  goToDetail: function (e) {
    const doctorId = e.currentTarget.dataset.id
    wx.navigateTo({
      url: '/packageA/pages/doctor-detail/doctor-detail?doctorId=' + doctorId
    })
  },

  goToAppointment: function (e) {
    const doctorId = e.currentTarget.dataset.id
    wx.navigateTo({
      url: '/packageA/pages/doctor-detail/doctor-detail?doctorId=' + doctorId
    })
  },

  onShareAppMessage: function () {
    return {
      title: '长沙脉和堂中医馆 — 在线预约挂号',
      path: '/pages/index/index'
    }
  }
})