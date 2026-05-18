# Unit 2: 专家浏览与详情 - 业务逻辑模型

## BL-010: 专家列表查询
```
getDoctors(keyword, clinicId, symptomTag, page, pageSize):
  1. 构建查询条件:
     - keyword不为空: name字段模糊匹配(正则)
     - clinicId不为空: clinicIds数组包含该clinicId
     - symptomTag不为空: tags数组包含该symptomTag
  2. 分页: skip = page * pageSize, limit = pageSize
  3. 查询doctors集合，按name排序
  4. 统计总数(count)
  5. 返回 { list, total, hasMore: (page+1)*pageSize < total }
```

## BL-011: 专家详情查询
```
getDoctorDetail(doctorId):
  1. 查询doctors集合，条件 _id = doctorId
  2. 根据doctor.clinicIds查询关联的clinics信息
  3. 查询该专家在其他医馆的坐诊信息(clinicIds中非当前医馆的)
  4. 返回 { doctor, clinics, otherClinics }
```

## BL-012: 排班查询
```
getSchedules(doctorId, clinicId, startDate, endDate):
  1. 查询schedules集合:
     - doctorId匹配
     - clinicId匹配
     - date在startDate和endDate之间
  2. 按date和timeSlot排序
  3. 按日期分组，计算每天状态:
     - 该日期有任一timeSlot的bookedSlots < totalSlots → 有号
     - 该日期所有timeSlot的bookedSlots >= totalSlots → 满
     - 该日期无排班记录 → 无
  4. 返回 { dates: [{ date, weekday, status, timeSlots }] }
```

## BL-013: 首页Tab切换
```
医馆列表Tab:
  - 展示医馆卡片列表（名称、地址）
  - 点击医馆可筛选该医馆的专家

医生推荐Tab（默认）:
  - 展示专家卡片列表
  - 支持搜索和筛选
```

## BL-014: 日期范围计算
```
默认展示当前日期起7天的排班:
  startDate = 今天
  endDate = 今天 + 6天
  生成日期数组: [今天, 明天, ..., 第7天]
  每个日期标注: MM-DD 和 周X
```
