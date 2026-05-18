# 组件方法设计

## 云函数方法签名

### CF-001: login
```
login()
  输入: 无（自动获取微信登录凭证）
  输出: { openid, userInfo, isNewUser }
  说明: 调用wx.cloud.callFunction，获取openid，查询/创建用户记录
```

### CF-002: getDoctors
```
getDoctors(params)
  输入: { keyword?, clinicId?, symptomTag?, page, pageSize }
  输出: { list: Doctor[], total, hasMore }
  说明: 支持关键词搜索(name模糊匹配)、医馆筛选、病症标签筛选、分页
```

### CF-003: getDoctorDetail
```
getDoctorDetail(params)
  输入: { doctorId }
  输出: { doctor: DoctorDetail, clinics: Clinic[], otherClinics: Clinic[] }
  说明: 返回专家完整信息、所属医馆信息、其他坐诊医馆
```

### CF-004: getSchedules
```
getSchedules(params)
  输入: { doctorId, clinicId, startDate, endDate }
  输出: { dates: DateSchedule[] }
  说明: DateSchedule = { date, weekday, status(有/无/满), timeSlots: TimeSlot[] }
        TimeSlot = { time, available: boolean }
```

### CF-005: createAppointment
```
createAppointment(params)
  输入: { doctorId, clinicId, scheduleId, patientId, symptomIds }
  输出: { appointmentId, payment: { timeStamp, nonceStr, package, signType, paySign } }
  说明: 校验号源→创建预约(pending)→调用微信支付统一下单→返回支付参数
```

### CF-006: cancelAppointment
```
cancelAppointment(params)
  输入: { appointmentId }
  输出: { success, refundId }
  说明: 校验预约状态→发起微信退款→更新预约状态为cancelled→释放号源
```

### CF-007: getMyAppointments
```
getMyAppointments(params)
  输入: { page, pageSize, status? }
  输出: { list: AppointmentDetail[], total, hasMore }
  说明: 按时间倒序返回，关联查询专家和医馆信息
```

### CF-008: payCallback
```
payCallback(event)
  输入: 微信支付回调XML数据
  输出: { return_code, return_msg }
  说明: 验证签名→更新预约状态为paid→更新号源bookedSlots
```

### CF-009: managePatient
```
managePatient(params)
  输入: { action: 'list'|'add'|'update'|'delete', data? }
  action='list': 输出 { list: Patient[] }
  action='add': 输入 { name, phone } → 输出 { patientId }
  action='update': 输入 { patientId, name, phone } → 输出 { success }
  action='delete': 输入 { patientId } → 输出 { success }
```

### CF-010: getSymptoms
```
getSymptoms()
  输入: 无
  输出: { list: Symptom[] }
  说明: 返回所有病症，按category分组
```

### CF-011: getClinics
```
getClinics()
  输入: 无
  输出: { list: Clinic[] }
  说明: 返回所有医馆信息
```

### CF-012: getBanners
```
getBanners()
  输入: 无
  输出: { list: Banner[] }
  说明: 返回启用状态的轮播图，按sort排序
```

## 前端页面关键方法

### 首页 (pages/index/index)
- onLoad(): 加载轮播图、专家列表、医馆列表、病症列表
- onSearch(keyword): 按关键词搜索专家
- onFilterClinic(clinicId): 按医馆筛选
- onFilterSymptom(symptomTag): 按病症筛选
- onTabChange(tab): 切换医馆列表/医生推荐
- onLoadMore(): 加载更多专家
- goToDetail(doctorId): 跳转专家详情

### 专家详情页 (pages/doctor-detail/doctor-detail)
- onLoad(doctorId): 加载专家详情和排班
- onDateSelect(date): 选择日期，加载时间段
- onTimeSelect(timeSlot): 选择时间段
- goToAppointment(): 跳转预约确认页
- onShare(): 分享专家给好友

### 预约确认页 (pages/appointment-confirm/appointment-confirm)
- onLoad(params): 加载预约信息
- selectPatient(): 跳转选择就诊人
- selectSymptom(): 跳转选择病症
- onSubmit(): 提交预约并发起微信支付
- onCancel(): 取消返回

### 个人中心页 (pages/profile/profile)
- onLoad(): 检查登录状态，加载用户信息
- onLogin(): 微信授权登录
- goToAppointments(): 跳转我的预约
- goToPatients(): 跳转就诊人管理
