const cloud = require('wx-server-sdk')
cloud.init({ env: cloud.DYNAMIC_CURRENT_ENV })
const db = cloud.database()

// 确保集合存在，不存在则创建
async function ensureCollection(name) {
  try {
    await db.createCollection(name)
    console.log('集合创建成功:', name)
  } catch (err) {
    // 集合已存在会报错，忽略即可
  }
}

exports.main = async (event, context) => {
  const wxContext = cloud.getWXContext()
  const openid = wxContext.OPENID
  const now = new Date()

  if (!openid) {
    console.error('无法获取 OPENID, wxContext:', wxContext)
    return { code: -1, msg: '无法获取用户身份' }
  }

  try {
    // 确保 users 集合存在
    await ensureCollection('users')

    // 更新用户资料（头像和昵称）
    if (event.action === 'updateProfile') {
      const { nickName, avatarUrl } = event
      const userRes = await db.collection('users').where({ openid }).get()
      if (userRes.data.length > 0) {
        await db.collection('users').doc(userRes.data[0]._id).update({
          data: { nickName, avatarUrl, updateTime: now }
        })
      }
      return { code: 0, openid, nickName, avatarUrl }
    }

    // 查询用户是否存在
    const userRes = await db.collection('users').where({ openid }).get()

    if (userRes.data.length > 0) {
      const user = userRes.data[0]
      await db.collection('users').doc(user._id).update({
        data: { updateTime: now }
      })
      return {
        code: 0,
        openid,
        nickName: user.nickName || '',
        avatarUrl: user.avatarUrl || '',
        isNewUser: false
      }
    } else {
      await db.collection('users').add({
        data: {
          openid,
          nickName: '',
          avatarUrl: '',
          phone: '',
          createTime: now,
          updateTime: now
        }
      })
      return {
        code: 0,
        openid,
        nickName: '',
        avatarUrl: '',
        isNewUser: true
      }
    }
  } catch (err) {
    console.error('登录失败:', err)
    return { code: -1, msg: '登录失败: ' + err.message }
  }
}
