const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const res = await db.collection('symptoms')
      .orderBy('sort', 'asc')
      .get()
    return { code: 0, list: res.data }
  } catch (err) {
    console.error('获取病症列表失败:', err)
    return { code: -1, msg: '获取病症列表失败', list: [] }
  }
}