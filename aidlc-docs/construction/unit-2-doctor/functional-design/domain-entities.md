# Unit 2: 专家浏览与详情 - 领域实体

## Entity: Doctor（专家/医生）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | String | 自动 | 云数据库自动生成 |
| name | String | 是 | 专家姓名 |
| title | String | 是 | 职称，如"国医大师，湖南中医药大学教授，博士生导师" |
| photo | String | 是 | 头像云存储URL |
| fee | Number | 是 | 挂号费（元） |
| specialties | Array[String] | 是 | 擅长标签，如["疑难杂症","肿瘤结节"] |
| tags | Array[String] | 是 | 展示标签（与specialties可相同） |
| description | String | 是 | 擅长详细描述 |
| brief | String | 是 | 个人简介 |
| clinicIds | Array[String] | 是 | 关联医馆ID列表 |
| notice | String | 否 | 挂号须知 |

## Entity: Schedule（排班）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | String | 自动 | 云数据库自动生成 |
| doctorId | String | 是 | 专家ID |
| clinicId | String | 是 | 医馆ID |
| date | String | 是 | 日期，格式 YYYY-MM-DD |
| timeSlot | String | 是 | 时间段，如"08:00-09:00" |
| totalSlots | Number | 是 | 总号源数（固定为1） |
| bookedSlots | Number | 是 | 已预约数，默认0 |
| status | String | 是 | 状态：available/full/closed |
