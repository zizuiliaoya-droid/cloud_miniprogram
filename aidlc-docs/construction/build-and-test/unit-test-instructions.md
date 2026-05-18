# 单元测试指南

## 说明

微信小程序云开发项目的测试策略以手动功能测试为主，辅以云函数本地调试。由于小程序框架限制，不使用传统的自动化单元测试框架。

## 云函数本地调试

### 1. 配置本地调试环境

```
1. 在开发者工具中右键点击云函数文件夹
2. 选择「本地调试」
3. 在弹出的调试面板中配置请求参数
```

### 2. 逐个测试云函数

#### login 云函数
```json
// 请求参数（自动注入 OPENID）
{}
// 预期: 返回 { code: 0, data: { openid, userInfo } }
```

#### getDoctors 云函数
```json
// 测试1: 无筛选
{ "clinicId": "", "symptomId": "", "keyword": "" }
// 预期: 返回所有医生列表

// 测试2: 按医馆筛选
{ "clinicId": "clinic_001", "symptomId": "", "keyword": "" }
// 预期: 返回该医馆的医生

// 测试3: 关键词搜索
{ "clinicId": "", "symptomId": "", "keyword": "张" }
// 预期: 返回姓名包含"张"的医生
```

#### getDoctorDetail 云函数
```json
{ "doctorId": "doctor_001" }
// 预期: 返回医生详细信息，包含 clinics 数组
```

#### getSchedules 云函数
```json
{ "doctorId": "doctor_001", "clinicId": "clinic_001" }
// 预期: 返回未来7天的排班信息
```

#### createAppointment 云函数
```json
{
  "doctorId": "doctor_001",
  "clinicId": "clinic_001",
  "scheduleId": "schedule_001",
  "date": "2026-03-10",
  "timeSlot": "09:00-10:00",
  "patientId": "patient_001",
  "symptoms": [{"_id": "s1", "name": "头痛"}],
  "fee": 50
}
// 预期: 返回 { code: 0, data: { appointmentId } }
```

#### cancelAppointment 云函数
```json
{ "appointmentId": "appointment_001" }
// 预期: 返回 { code: 0 }，预约状态变为"已取消"
```

#### getMyAppointments 云函数
```json
{}
// 预期: 返回当前用户的预约列表
```

#### managePatient 云函数
```json
// 测试1: 获取列表
{ "action": "list" }

// 测试2: 添加就诊人
{ "action": "add", "data": { "name": "测试用户", "phone": "13800138000" } }

// 测试3: 更新就诊人
{ "action": "update", "data": { "_id": "patient_001", "name": "更新名称", "phone": "13900139000" } }

// 测试4: 删除就诊人
{ "action": "delete", "data": { "_id": "patient_001" } }
```

#### getClinics / getSymptoms / getBanners 云函数
```json
// 无参数
{}
// 预期: 返回对应集合的数据列表
```

## 测试检查清单

### 云函数测试 (12个)
- [ ] login - 登录返回用户信息
- [ ] getDoctors - 列表/搜索/筛选正常
- [ ] getDoctorDetail - 详情数据完整
- [ ] getSchedules - 排班数据正确
- [ ] createAppointment - 创建预约成功
- [ ] cancelAppointment - 取消预约成功
- [ ] getMyAppointments - 预约列表正确
- [ ] payCallback - 支付回调处理正确
- [ ] managePatient - 增删改查正常
- [ ] getClinics - 医馆列表正常
- [ ] getSymptoms - 病症列表正常
- [ ] getBanners - 轮播图数据正常

### 数据验证
- [ ] 数据库集合权限设置正确
- [ ] 查询结果数据结构符合预期
- [ ] 空数据场景处理正确
