# Unit 1: 基础框架与数据层 - 领域实体

## Entity: User（用户）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | String | 自动 | 云数据库自动生成 |
| openid | String | 是 | 微信openid，唯一标识 |
| nickName | String | 否 | 微信昵称 |
| avatarUrl | String | 否 | 微信头像URL |
| phone | String | 否 | 手机号（预留） |
| createTime | Date | 是 | 创建时间 |
| updateTime | Date | 是 | 更新时间 |

## Entity: Clinic（医馆）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | String | 自动 | 云数据库自动生成 |
| name | String | 是 | 医馆名称，如"脉和堂中医馆" |
| address | String | 是 | 详细地址 |
| latitude | Number | 是 | 纬度（用于地图导航） |
| longitude | Number | 是 | 经度（用于地图导航） |
| phone | String | 否 | 联系电话 |

## Entity: Symptom（病症）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | String | 自动 | 云数据库自动生成 |
| name | String | 是 | 病症名称，如"疑难杂症"、"肿瘤结节" |
| category | String | 否 | 分类（预留） |

## Entity: Banner（轮播图）

| 字段 | 类型 | 必填 | 说明 |
|------|------|------|------|
| _id | String | 自动 | 云数据库自动生成 |
| imageUrl | String | 是 | 图片云存储URL |
| linkType | String | 否 | 链接类型：doctor/clinic/none |
| linkId | String | 否 | 关联ID（专家ID或医馆ID） |
| sort | Number | 是 | 排序权重，数字越小越靠前 |
| status | Number | 是 | 状态：1=启用，0=禁用 |
