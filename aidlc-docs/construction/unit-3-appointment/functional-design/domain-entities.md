# Unit 3: 预约与就诊人管理 - 领域实体

## Entity: Appointment（预约记录）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | String | 自动 | 云数据库自动生成 |
| userId | String | 是 | 用户openid |
| doctorId | String | 是 | 专家ID |
| clinicId | String | 是 | 医馆ID |
| patientId | String | 是 | 就诊人ID |
| scheduleId | String | 是 | 排班ID |
| date | String | 是 | 预约日期 YYYY-MM-DD |
| timeSlot | String | 是 | 时间段 如"08:00-09:00" |
| symptomIds | Array[String] | 是 | 选择的病症ID列表 |
| status | String | 是 | pending/paid/completed/cancelled |
| fee | Number | 是 | 挂号费 |
| paymentId | String | 否 | 微信支付订单号 |
| createTime | Date | 是 | 创建时间 |
| updateTime | Date | 是 | 更新时间 |

## Entity: Patient（就诊人）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | String | 自动 | 云数据库自动生成 |
| userId | String | 是 | 所属用户openid |
| name | String | 是 | 就诊人姓名 |
| phone | String | 是 | 手机号 |
| createTime | Date | 是 | 创建时间 |
| updateTime | Date | 是 | 更新时间 |
