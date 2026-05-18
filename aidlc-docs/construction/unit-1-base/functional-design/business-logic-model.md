# Unit 1: 基础框架与数据层 - 业务逻辑模型

## BL-001: 微信登录流程

```
1. 前端调用 wx.cloud.callFunction({ name: 'login' })
2. 云函数获取 OPENID（云开发自动注入 event.userInfo.openId）
3. 查询 users 集合是否存在该 openid
   - 存在: 更新 updateTime，返回用户信息
   - 不存在: 创建新用户记录，返回用户信息 + isNewUser=true
4. 前端将用户信息存入本地缓存（wx.setStorageSync）
5. 后续请求通过云函数自动获取 openid 鉴权
```

**说明**: 微信小程序云开发中，云函数可通过 cloud.getWXContext() 直接获取调用者的 openid，无需传统的 wx.login + code2session 流程。

## BL-002: 基础数据加载策略

```
1. 医馆列表（getClinics）:
   - 查询 clinics 集合全部数据
   - 按名称排序
   - 前端缓存，有效期30分钟

2. 病症列表（getSymptoms）:
   - 查询 symptoms 集合全部数据
   - 按 category 分组
   - 前端缓存，有效期30分钟

3. 轮播图（getBanners）:
   - 查询 banners 集合，条件 status=1
   - 按 sort 升序排列
   - 不缓存，每次进入首页刷新
```

## BL-003: 全局状态管理

```
App globalData:
  - userInfo: 当前登录用户信息（openid, nickName, avatarUrl）
  - isLogin: 是否已登录
  - clinics: 医馆列表缓存
  - symptoms: 病症列表缓存
```

## BL-004: Tab导航配置

```
底部Tab（3个）:
  - 专家预约: pages/index/index（图标: 预约图标）
  - 商城: pages/shop/shop（图标: 商城图标）
  - 我的: pages/profile/profile（图标: 用户图标）
```
