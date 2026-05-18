# 组件依赖关系

## 页面 → 云函数依赖矩阵

| 页面 | login | getDoctors | getDoctorDetail | getSchedules | createAppointment | cancelAppointment | getMyAppointments | managePatient | getSymptoms | getClinics | getBanners |
|------|-------|-----------|----------------|-------------|-------------------|-------------------|-------------------|---------------|-------------|------------|------------|
| 首页 | ✓ | ✓ | | | | | | | | ✓ | ✓ |
| 专家详情 | | | ✓ | ✓ | | | | | | | |
| 预约确认 | | | | | ✓ | | | | ✓ | | |
| 选择病症 | | | | | | | | | ✓ | | |
| 就诊人管理 | | | | | | | | ✓ | | | |
| 添加就诊人 | | | | | | | | ✓ | | | |
| 个人中心 | ✓ | | | | | | | | | | |
| 我的预约 | | | | | | ✓ | ✓ | | | | |

## 云函数 → 数据库集合依赖

| 云函数 | users | doctors | clinics | schedules | appointments | patients | symptoms | banners |
|--------|-------|---------|---------|-----------|-------------|----------|----------|---------|
| login | ✓(RW) | | | | | | | |
| getDoctors | | ✓(R) | ✓(R) | | | | | |
| getDoctorDetail | | ✓(R) | ✓(R) | | | | | |
| getSchedules | | | | ✓(R) | | | | |
| createAppointment | | | | ✓(RW) | ✓(RW) | | | |
| cancelAppointment | | | | ✓(RW) | ✓(RW) | | | |
| getMyAppointments | | ✓(R) | ✓(R) | | ✓(R) | ✓(R) | | |
| payCallback | | | | ✓(RW) | ✓(RW) | | | |
| managePatient | | | | | | ✓(RW) | | |
| getSymptoms | | | | | | | ✓(R) | |
| getClinics | | | | | | | | |
| getBanners | | | | | | | | ✓(R) |

R = 读取, RW = 读写

## 外部服务依赖

| 云函数 | 微信登录API | 微信支付API | 微信退款API |
|--------|-----------|-----------|-----------|
| login | ✓ | | |
| createAppointment | | ✓ | |
| cancelAppointment | | | ✓ |
| payCallback | | ✓(验签) | |

## 数据流向

```
用户操作 → 小程序页面 → wx.cloud.callFunction → 云函数 → 云数据库
                                                    ↓
                                              微信开放平台(登录/支付)
```
