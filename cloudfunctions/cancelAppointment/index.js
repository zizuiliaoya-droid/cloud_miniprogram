const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const { appointmentId, reason } = event

  try {
    // 1. 查询预约记录
    const res = await db.collection('appointments').doc(appointmentId).get()
    const appointment = res.data

    if (appointment.userId !== openid) {
      return { code: 1, msg: '无权操作此预约' }
    }

    // pending 状态（未支付）直接取消，号源未占用，无需释放
    if (appointment.status === 'pending') {
      await db.collection('appointments').doc(appointmentId).update({
        data: { status: 'cancelled', updateTime: new Date() }
      })
      return { code: 0, msg: '已取消' }
    }

    // paid 状态：提交退款申请，进入人工审核流程
    if (appointment.status === 'paid') {
      await db.collection('appointments').doc(appointmentId).update({
        data: {
          status: 'refund_pending',
          refundReason: reason || '用户申请取消',
          refundRequestTime: new Date(),
          updateTime: new Date()
        }
      })
      return { code: 0, msg: '退款申请已提交，等待审核（1-3个工作日）' }
    }

    if (appointment.status === 'refund_pending') {
      return { code: 2, msg: '退款申请已提交，请等待审核' }
    }

    if (appointment.status === 'cancelled' || appointment.status === 'refunded') {
      return { code: 2, msg: '该预约已取消' }
    }

    return { code: 2, msg: '该预约状态不可取消' }
  } catch (err) {
    console.error('取消预约失败:', err)
    return { code: -1, msg: '取消预约失败，请重试' }
  }
}
