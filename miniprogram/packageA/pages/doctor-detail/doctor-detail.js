const api = require('../../../utils/api')
const util = require('../../../utils/util')

Page({
  data: {
    doctor: null,
    clinics: [],
    currentClinic: null,
    otherClinics: [],
    dates: [],
    selectedDateIndex: -1,
    selectedTimeSlot: null,
    selectedScheduleId: '',
    loading: true,
    scheduleLoading: false,
    scheduleLoadFailed: false,
    noScheduleData: false
  },

  onLoad: function (options) {
    const { doctorId, clinicId } = options
    this.doctorId = doctorId
    this.preferredClinicId = clinicId || ''
    this.loadDetail()
  },

  loadDetail: function () {
    this.setData({ loading: true })
    console.log('[loadDetail] 开始加载, doctorId:', this.doctorId)
    api.getDoctorDetail({ doctorId: this.doctorId }).then(res => {
      console.log('[loadDetail] 成功, doctor:', res.doctor && res.doctor.name, 'clinics:', (res.clinics || []).length)
      const doctor = res.doctor
      const clinics = res.clinics || []
      const currentClinic = this.preferredClinicId
        ? clinics.find(c => c._id === this.preferredClinicId) || clinics[0]
        : clinics[0]
      const otherClinics = clinics.filter(c => c._id !== (currentClinic && currentClinic._id))

      doctor.feeDisplay = Number(doctor.fee).toFixed(2)

      this.setData({
        doctor,
        clinics,
        currentClinic,
        otherClinics,
        loading: false
      })

      if (currentClinic) {
        console.log('[loadDetail] 开始加载排班, clinicId:', currentClinic._id)
        this.loadSchedules(currentClinic._id)
      } else {
        console.warn('[loadDetail] 无关联医馆，无法加载排班')
      }
    }).catch(err => {
      console.error('[loadDetail] 失败:', err)
      this.setData({ loading: false })
      wx.showToast({ title: '加载医生信息失败，请返回重试', icon: 'none', duration: 3000 })
    })
  },

  loadSchedules: function (clinicId) {
    const today = new Date()
    const endDay = new Date()
    endDay.setDate(today.getDate() + 6)

    this.setData({ scheduleLoading: true, scheduleLoadFailed: false, noScheduleData: false })

    api.getSchedules({
      doctorId: this.doctorId,
      clinicId,
      startDate: util.formatDate(today),
      endDate: util.formatDate(endDay)
    }).then(res => {
      const dates = res.dates || []
      // 默认选中第一个有号的日期
      let selectedDateIndex = dates.findIndex(d => d.status === 'available')
      // 无有号日期但有日期数据时，选中第一个
      if (selectedDateIndex === -1 && dates.length > 0) {
        selectedDateIndex = 0
      }
      const noScheduleData = dates.length === 0 || dates.every(d => d.status === 'none')

      this.setData({
        dates,
        selectedDateIndex,
        noScheduleData,
        scheduleLoading: false,
        scheduleLoadFailed: false
      })
    }).catch(err => {
      console.error('[loadSchedules] 失败:', err)
      this.setData({
        dates: [],
        selectedDateIndex: -1,
        scheduleLoading: false,
        scheduleLoadFailed: true
      })
    })
  },

  // 重试加载排班
  retryLoadSchedules: function () {
    if (this.data.currentClinic) {
      this.loadSchedules(this.data.currentClinic._id)
    }
  },

  onDateSelect: function (e) {
    const index = e.currentTarget.dataset.index
    const date = this.data.dates[index]
    if (!date || date.status === 'none' || date.status === 'full') return
    this.setData({
      selectedDateIndex: index,
      selectedTimeSlot: null,
      selectedScheduleId: ''
    })
  },

  onTimeSelect: function (e) {
    const { slot, id } = e.currentTarget.dataset
    if (!e.currentTarget.dataset.available) return
    this.setData({
      selectedTimeSlot: slot,
      selectedScheduleId: id
    })
  },

  goToAppointment: function () {
    if (!this.data.selectedTimeSlot) {
      wx.showToast({ title: '请选择预约时间', icon: 'none' })
      return
    }
    const date = this.data.dates[this.data.selectedDateIndex]
    if (!date) {
      wx.showToast({ title: '请选择预约日期', icon: 'none' })
      return
    }
    const clinicId = this.data.currentClinic ? this.data.currentClinic._id : ''
    const params = [
      'doctorId=' + this.doctorId,
      'clinicId=' + clinicId,
      'scheduleId=' + this.data.selectedScheduleId,
      'date=' + date.date,
      'timeSlot=' + this.data.selectedTimeSlot
    ].join('&')
    wx.navigateTo({
      url: '/packageA/pages/appointment-confirm/appointment-confirm?' + params
    })
  },

  onShareAppMessage: function () {
    const doctor = this.data.doctor
    if (!doctor) return {}
    return {
      title: doctor.name + ' - ' + (this.data.currentClinic ? this.data.currentClinic.name : ''),
      path: '/packageA/pages/doctor-detail/doctor-detail?doctorId=' + this.doctorId
    }
  },

  onShareClick: function () {},

  goToOtherClinic: function (e) {
    const clinicId = e.currentTarget.dataset.clinicId
    this.preferredClinicId = clinicId
    const currentClinic = this.data.clinics.find(c => c._id === clinicId)
    const otherClinics = this.data.clinics.filter(c => c._id !== clinicId)
    this.setData({
      currentClinic,
      otherClinics,
      dates: [],
      selectedDateIndex: -1,
      selectedTimeSlot: null,
      selectedScheduleId: ''
    })
    this.loadSchedules(clinicId)
  }
})
