# 组件设计

## 前端组件（小程序页面）

### Page-001: 首页 (pages/index/index)
- **职责**: 展示专家列表、搜索、筛选、轮播图
- **关联故事**: US-001, US-002, US-003, US-004, US-005, US-006

### Page-002: 专家详情页 (pages/doctor-detail/doctor-detail)
- **职责**: 展示专家详细信息、排班时间选择
- **关联故事**: US-007, US-008, US-009, US-010

### Page-003: 预约确认页 (pages/appointment-confirm/appointment-confirm)
- **职责**: 确认预约信息、选择就诊人和病症、发起支付
- **关联故事**: US-011, US-013

### Page-004: 选择病症页 (pages/symptom-select/symptom-select)
- **职责**: 展示病症分类列表，支持选择
- **关联故事**: US-012

### Page-005: 就诊人管理页 (pages/patient-manage/patient-manage)
- **职责**: 就诊人列表、添加、编辑、删除
- **关联故事**: US-015, US-016, US-017

### Page-006: 添加/编辑就诊人页 (pages/patient-edit/patient-edit)
- **职责**: 就诊人信息表单（姓名、手机号）
- **关联故事**: US-016, US-017

### Page-007: 个人中心页 (pages/profile/profile)
- **职责**: 用户信息展示、功能入口
- **关联故事**: US-018, US-020

### Page-008: 我的预约页 (pages/my-appointments/my-appointments)
- **职责**: 预约记录列表、取消预约
- **关联故事**: US-019, US-014

### Page-009: 商城占位页 (pages/shop/shop)
- **职责**: MVP阶段占位，显示"即将上线"
- **关联故事**: US-023

## 云函数组件

### CF-001: login
- **职责**: 微信登录，获取openid，创建/更新用户记录
- **触发**: 用户首次进入小程序或登录态过期

### CF-002: getDoctors
- **职责**: 查询专家列表，支持分页、搜索、按医馆/病症筛选
- **触发**: 首页加载、搜索、筛选操作

### CF-003: getDoctorDetail
- **职责**: 查询专家详细信息及排班数据
- **触发**: 进入专家详情页

### CF-004: getSchedules
- **职责**: 查询指定专家指定日期范围的排班和号源状态
- **触发**: 详情页选择日期

### CF-005: createAppointment
- **职责**: 创建预约记录，校验号源可用性，调用微信支付
- **触发**: 用户点击"立即预约"

### CF-006: cancelAppointment
- **职责**: 取消预约，发起微信退款
- **触发**: 用户取消预约

### CF-007: getMyAppointments
- **职责**: 查询当前用户的预约记录列表
- **触发**: 进入"我的预约"页

### CF-008: payCallback
- **职责**: 微信支付回调处理，更新预约状态
- **触发**: 微信支付系统回调

### CF-009: managePatient
- **职责**: 就诊人CRUD操作（增删改查）
- **触发**: 就诊人管理相关操作

### CF-010: getSymptoms
- **职责**: 查询病症分类列表
- **触发**: 选择病症页加载

### CF-011: getClinics
- **职责**: 查询医馆列表
- **触发**: 首页筛选、医馆列表Tab

### CF-012: getBanners
- **职责**: 查询轮播图数据
- **触发**: 首页加载

## 数据库集合

### DB-001: users
- **字段**: _id, openid, nickName, avatarUrl, phone, createTime, updateTime

### DB-002: doctors
- **字段**: _id, name, title, photo, fee, specialties(Array), tags(Array), description, brief, clinicIds(Array), notice

### DB-003: clinics
- **字段**: _id, name, address, latitude, longitude, phone

### DB-004: schedules
- **字段**: _id, doctorId, clinicId, date, timeSlot(如"08:00-09:00"), totalSlots(固定1), bookedSlots, status(available/full/closed)

### DB-005: appointments
- **字段**: _id, userId, doctorId, clinicId, patientId, scheduleId, date, timeSlot, symptomIds(Array), status(pending/paid/completed/cancelled), paymentId, fee, createTime, updateTime

### DB-006: patients
- **字段**: _id, userId, name, phone, createTime, updateTime

### DB-007: symptoms
- **字段**: _id, name, category

### DB-008: banners
- **字段**: _id, imageUrl, linkType, linkId, sort, status
