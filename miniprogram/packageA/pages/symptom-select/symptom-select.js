const app = getApp()

Page({
  data: {
    symptoms: [],
    selected: [],
    selectedMap: {}
  },

  onLoad: function () {
    app.getSymptoms().then(list => {
      this.setData({ symptoms: list })
    }).catch(() => {
      this.setData({ symptoms: [] })
    })
  },

  onToggle: function (e) {
    const id = e.currentTarget.dataset.id
    const name = e.currentTarget.dataset.name
    let selected = this.data.selected
    const selectedMap = this.data.selectedMap
    const index = selected.findIndex(s => s._id === id)
    if (index >= 0) {
      selected.splice(index, 1)
      delete selectedMap[id]
    } else {
      selected.push({ _id: id, name })
      selectedMap[id] = true
    }
    this.setData({ selected, selectedMap })
  },

  isSelected: function (id) {
    return this.data.selected.some(s => s._id === id)
  },

  onConfirm: function () {
    if (this.data.selected.length === 0) {
      wx.showToast({ title: '请至少选择一个病症', icon: 'none' })
      return
    }
    wx.setStorageSync('selectedSymptoms', this.data.selected)
    wx.navigateBack()
  }
})