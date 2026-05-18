# 服务层设计

## 服务架构概览

采用微信小程序云开发架构，服务层由云函数实现，前端通过 wx.cloud.callFunction 调用。

```
+------------------+     +------------------+     +------------------+
|   小程序前端      |     |   云函数层        |     |   数据层          |
|                  |     |                  |     |                  |
| - 9个页面        | --> | - 12个云函数      | --> | - 云数据库(8集合)  |
| - UI组件         |     | - 业务逻辑        |     | - 云存储(图片)     |
| - 本地缓存       |     | - 数据校验        |     |                  |
+------------------+     +------------------+     +------------------+
                               |
                               v
                    +------------------+
                    |   微信开放平台    |
                    |                  |
                    | - 登录服务        |
                    | - 支付服务        |
                    | - 分享服务        |
                    +------------------+
```

## 服务分组

### 1. 用户服务 (User Service)
- **云函数**: login
- **职责**: 用户认证、用户信息管理
- **依赖**: 微信登录API、users集合

### 2. 专家服务 (Doctor Service)
- **云函数**: getDoctors, getDoctorDetail
- **职责**: 专家信息查询、搜索、筛选
- **依赖**: doctors集合、clinics集合

### 3. 排班服务 (Schedule Service)
- **云函数**: getSchedules
- **职责**: 排班查询、号源状态管理
- **依赖**: schedules集合

### 4. 预约服务 (Appointment Service)
- **云函数**: createAppointment, cancelAppointment, getMyAppointments, payCallback
- **职责**: 预约创建、取消、查询、支付处理
- **依赖**: appointments集合、schedules集合、微信支付API

### 5. 就诊人服务 (Patient Service)
- **云函数**: managePatient
- **职责**: 就诊人CRUD
- **依赖**: patients集合

### 6. 基础数据服务 (Base Data Service)
- **云函数**: getSymptoms, getClinics, getBanners
- **职责**: 病症、医馆、轮播图等基础数据查询
- **依赖**: symptoms集合、clinics集合、banners集合

## 关键业务流程

### 预约支付流程
```
用户选择时间段 → 填写预约信息 → 点击立即预约
  → createAppointment云函数:
    1. 校验号源可用性(schedules.bookedSlots < totalSlots)
    2. 创建预约记录(status=pending)
    3. 调用微信支付统一下单API
    4. 返回支付参数给前端
  → 前端调用wx.requestPayment发起支付
  → 微信支付回调payCallback:
    1. 验证签名
    2. 更新预约状态为paid
    3. 更新schedules.bookedSlots += 1
  → 前端跳转预约成功页
```

### 取消退款流程
```
用户点击取消预约 → 二次确认
  → cancelAppointment云函数:
    1. 校验预约状态为paid
    2. 调用微信退款API(全额退款)
    3. 更新预约状态为cancelled
    4. 更新schedules.bookedSlots -= 1
  → 前端刷新预约列表
```
