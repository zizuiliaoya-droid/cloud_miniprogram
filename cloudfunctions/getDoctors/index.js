const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()
const _ = db.command

exports.main = async (event, context) => {
  const { keyword, clinicId, symptomTag, page = 0, pageSize = 10 } = event

  try {
    let where = {}

    if (keyword) {
      where.name = db.RegExp({ regexp: keyword, options: 'i' })
    }
    if (clinicId) {
      where.clinicIds = clinicId
    }
    if (symptomTag) {
      where.tags = symptomTag
    }

    const countRes = await db.collection('doctors').where(where).count()
    const total = countRes.total

    const listRes = await db.collection('doctors')
      .where(where)
      .orderBy('sort', 'asc')
      .skip(page * pageSize)
      .limit(pageSize)
      .get()

    return {
      code: 0,
      list: listRes.data,
      total,
      hasMore: (page + 1) * pageSize < total
    }
  } catch (err) {
    console.error('获取专家列表失败:', err)
    return { code: -1, msg: '获取专家列表失败', list: [], total: 0, hasMore: false }
  }
}