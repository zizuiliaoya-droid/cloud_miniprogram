# 工作单元定义

## 架构说明

本项目为微信小程序单体应用，采用云开发架构。按功能模块划分为3个工作单元，按依赖顺序开发。

## 代码组织结构

```
miniprogram/                    # 小程序前端
  ├── app.js / app.json / app.wxss
  ├── pages/                    # 页面
  │   ├── index/                # 首页
  │   ├── doctor-detail/        # 专家详情
  │   ├── appointment-confirm/  # 预约确认
  │   ├── symptom-select/       # 选择病症
  │   ├── patient-manage/       # 就诊人管理
  │   ├── patient-edit/         # 添加/编辑就诊人
  │   ├── profile/              # 个人中心
  │   ├── my-appointments/      # 我的预约
  │   └── shop/                 # 商城占位
  ├── components/               # 公共组件
  ├── utils/                    # 工具函数
  ├── images/                   # 本地图片资源
  └── styles/                   # 公共样式
cloudfunctions/                 # 云函数
  ├── login/
  ├── getDoctors/
  ├── getDoctorDetail/
  ├── getSchedules/
  ├── createAppointment/
  ├── cancelAppointment/
  ├── getMyAppointments/
  ├── payCallback/
  ├── managePatient/
  ├── getSymptoms/
  ├── getClinics/
  └── getBanners/
```

---

## Unit 1: 基础框架与数据层

**优先级**: 最高（其他单元依赖此单元）

**范围**:
- 小程序项目初始化（app.js, app.json, app.wxss, project.config.json）
- 云开发环境初始化
- 公共样式和工具函数
- 云函数: login, getClinics, getSymptoms, getBanners
- 数据库集合创建和初始数据
- 个人中心页（微信登录）
- 底部Tab导航配置
- 商城占位页

**交付物**:
- 可运行的小程序骨架
- 微信登录功能
- 基础数据查询云函数
- 数据库集合和示例数据

---

## Unit 2: 专家浏览与详情

**优先级**: 高（预约功能依赖此单元）

**范围**:
- 首页（专家列表、搜索、筛选、轮播图、Tab切换）
- 专家详情页（信息展示、排班时间选择、其他坐诊医馆）
- 云函数: getDoctors, getDoctorDetail, getSchedules
- 分享功能

**交付物**:
- 完整的首页功能
- 专家详情和排班查看
- 搜索和筛选功能

---

## Unit 3: 预约与就诊人管理

**优先级**: 高（核心业务功能）

**范围**:
- 预约确认页（信息展示、就诊人选择、病症选择、提交支付）
- 选择病症页
- 就诊人管理页和添加/编辑页
- 我的预约页（预约列表、取消预约）
- 云函数: createAppointment, cancelAppointment, getMyAppointments, payCallback, managePatient
- 微信支付集成
- 微信退款集成

**交付物**:
- 完整的预约流程（选择→确认→支付）
- 就诊人管理功能
- 预约记录和取消功能
- 微信支付/退款集成
