const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

async function ensureCollection(name) {
  try { await db.createCollection(name) } catch (e) { /* 已存在 */ }
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { action, data } = event
  const now = new Date()

  try {
    await ensureCollection('patients')
    switch (action) {
      case 'list': {
        const res = await db.collection('patients')
          .where({ userId: openid })
          .orderBy('createTime', 'desc')
          .get()
        return { code: 0, list: res.data }
      }

      case 'add': {
        const res = await db.collection('patients').add({
          data: {
            userId: openid,
            name: data.name,
            phone: data.phone,
            createTime: now,
            updateTime: now
          }
        })
        return { code: 0, patientId: res._id }
      }

      case 'update': {
        await db.collection('patients').doc(data.patientId).update({
          data: {
            name: data.name,
            phone: data.phone,
            updateTime: now
          }
        })
        return { code: 0, msg: '更新成功' }
      }

      case 'delete': {
        // 检查是否有关联的未完成预约
        const appointmentCount = await db.collection('appointments')
          .where({
            patientId: data.patientId,
            status: 'paid'
          }).count()

        if (appointmentCount.total > 0) {
          return { code: 1, msg: '该就诊人有未完成的预约，无法删除' }
        }

        await db.collection('patients').doc(data.patientId).remove()
        return { code: 0, msg: '删除成功' }
      }

      default:
        return { code: -1, msg: '未知操作' }
    }
  } catch (err) {
    console.error('就诊人管理失败:', err)
    return { code: -1, msg: '操作失败，请重试' }
  }
}