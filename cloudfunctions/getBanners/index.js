const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

exports.main = async (event, context) => {
  try {
    const _ = db.command
    const res = await db.collection('banners')
      .where({
        status: _.or(_.eq(1), _.eq('1'))
      })
      .orderBy('sort', 'asc')
      .get()
    return { code: 0, list: res.data }
  } catch (err) {
    console.error('获取轮播图失败:', err)
    return { code: -1, msg: '获取轮播图失败', list: [] }
  }
}