const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

/**
 * 管理排班状态
 * 
 * action: 'setFull' | 'setAvailable' | 'list'
 * 
 * setFull - 设置为已满
 *   参数: scheduleId (单个) 或 doctorId + date + timeSlots (批量)
 *   示例1: { action: 'setFull', scheduleId: 'xxx' }
 *   示例2: { action: 'setFull', doctorId: 'xxx', date: '2026-03-08', timeSlots: ['08:00-08:30', '08:30-09:00'] }
 *   示例3: { action: 'setFull', doctorId: 'xxx', date: '2026-03-08' }  // 整天设满
 * 
 * setAvailable - 设置为有号
 *   参数同上
 * 
 * list - 查看某医生某天的排班状态
 *   参数: doctorId, date
 */
exports.main = async (event, context) => {
  const { action } = event

  try {
    if (action === 'list') {
      const { doctorId, date } = event
      const res = await db.collection('schedules')
        .where({ doctorId, date })
        .orderBy('timeSlot', 'asc')
        .get()
      return {
        code: 0,
        list: res.data.map(s => ({
          _id: s._id,
          timeSlot: s.timeSlot,
          capacity: s.capacity || 1,
          booked: s.booked || 0,
          status: (s.booked || 0) >= (s.capacity || 1) ? '已满' : '有号'
        }))
      }
    }

    if (action === 'setFull' || action === 'setAvailable') {
      const bookedValue = action === 'setFull' ? 1 : 0

      // 单个修改
      if (event.scheduleId) {
        await db.collection('schedules').doc(event.scheduleId).update({
          data: { booked: bookedValue }
        })
        return { code: 0, msg: '更新成功', count: 1 }
      }

      // 批量修改
      const { doctorId, date, timeSlots } = event
      if (!doctorId || !date) {
        return { code: -1, msg: '请提供 doctorId 和 date' }
      }

      const where = { doctorId, date }
      if (timeSlots && timeSlots.length > 0) {
        where.timeSlot = db.command.in(timeSlots)
      }

      const res = await db.collection('schedules').where(where).get()
      let count = 0
      for (const s of res.data) {
        await db.collection('schedules').doc(s._id).update({
          data: { booked: bookedValue }
        })
        count++
      }
      return { code: 0, msg: '更新成功', count }
    }

    return { code: -1, msg: '未知操作，支持: list / setFull / setAvailable' }
  } catch (err) {
    console.error('更新排班失败:', err)
    return { code: -1, msg: err.message }
  }
}
