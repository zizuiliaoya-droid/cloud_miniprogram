# Bugfix 需求文档

## 简介

在医生详情页中，"选择时间"区域完全为空，用户无法看到任何日期按钮和时间段选项，导致无法完成预约流程。该 bug 影响核心预约功能，用户无法选择预约时间。

经过代码分析，发现多个潜在原因导致排班数据无法正确加载和显示：

1. **排班数据过期**：`initDB` 生成的排班数据是基于运行时的未来7天，随着时间推移这些日期已过期，`getSchedules` 查询当前未来7天时匹配不到任何记录。
2. **日期范围不匹配**：`loadSchedules` 从今天开始查询，但 `initDB` 生成排班从明天开始（`i = 1`），今天始终没有排班。
3. **错误处理缺失**：`loadSchedules` 方法没有 `.catch` 错误处理，如果云函数调用失败，`dates` 数组保持为空，页面静默失败，用户看不到任何提示。
4. **时区问题**：`getSchedules` 云函数中使用 `new Date(startDate)` 和 `toISOString().slice(0, 10)` 构建日期列表，在非 UTC 时区环境下可能产生日期偏移，导致生成的日期字符串与数据库中的日期不匹配。

## Bug 分析

### 当前行为（缺陷）

1.1 WHEN 用户进入医生详情页且数据库中的排班数据日期已过期（initDB 运行时间较早） THEN 系统在"选择时间"区域不显示任何日期按钮和时间段，整个区域为空白

1.2 WHEN `getSchedules` 云函数在构建日期列表时使用 `new Date(dateString)` 解析日期字符串 THEN 系统在非 UTC 时区的云函数环境中可能产生日期偏移（如 `2026-03-05` 被解析为 `2026-03-04T16:00:00Z`），导致 `toISOString().slice(0, 10)` 返回前一天的日期，与数据库中的排班日期不匹配

1.3 WHEN `loadSchedules` 云函数调用失败（网络错误、权限问题等） THEN 系统没有任何错误提示，`dates` 数组保持为空，用户看到空白的选择时间区域，不知道发生了什么

1.4 WHEN 所有日期的排班状态均为 `'none'`（无排班数据）或 `'full'`（已满） THEN 系统不会自动选中任何日期（`selectedDateIndex` 为 `-1`），时间段列表不显示，且没有给用户任何提示说明原因

### 期望行为（正确）

2.1 WHEN 用户进入医生详情页 THEN 系统 SHALL 正确查询当前日期范围内的排班数据，即使 `initDB` 运行时间较早，也应能查询到有效的排班记录；如果确实没有排班数据，应显示明确的提示信息（如"暂无排班"）

2.2 WHEN `getSchedules` 云函数构建日期列表时 THEN 系统 SHALL 使用不受时区影响的日期处理方式，确保生成的日期字符串与数据库中存储的日期格式完全一致

2.3 WHEN `loadSchedules` 云函数调用失败时 THEN 系统 SHALL 捕获错误并向用户显示友好的错误提示（如"加载排班失败，请重试"），而不是静默失败显示空白

2.4 WHEN 所有日期均无可用排班时 THEN 系统 SHALL 仍然显示日期按钮列表（让用户看到日期范围），并在时间段区域显示明确的提示信息（如"该时间段暂无号源"），帮助用户理解当前状态

### 不变行为（回归预防）

3.1 WHEN 数据库中有当前日期范围内的有效排班数据且 `clinicId` 匹配 THEN 系统 SHALL 继续正确显示日期按钮和对应的时间段列表，默认选中第一个有号的日期

3.2 WHEN 用户点击有号的日期按钮 THEN 系统 SHALL 继续正确切换显示该日期下的时间段列表，并允许用户选择可用的时间段

3.3 WHEN 用户选择时间段后点击"立即预约" THEN 系统 SHALL 继续正确跳转到预约确认页面，并携带正确的 `doctorId`、`clinicId`、`scheduleId`、`date`、`timeSlot` 参数

3.4 WHEN 用户切换到其他坐诊医馆 THEN 系统 SHALL 继续正确重新加载该医馆的排班数据并更新显示

---

### Bug 条件推导

**Bug 条件函数** — 识别触发 bug 的输入：

```pascal
FUNCTION isBugCondition(X)
  INPUT: X of type ScheduleQueryInput { doctorId, clinicId, startDate, endDate, dbSchedules[] }
  OUTPUT: boolean
  
  // 当以下任一条件成立时触发 bug：
  // 1. 数据库中没有匹配当前日期范围的排班记录（数据过期）
  // 2. 云函数中日期处理存在时区偏移
  // 3. 云函数调用失败
  RETURN (
    dbSchedules 中没有 date 在 [startDate, endDate] 范围内的记录
    OR 云函数环境时区导致日期字符串偏移
    OR 云函数调用抛出异常
  )
END FUNCTION
```

**属性规约** — 定义 buggy 输入的正确行为：

```pascal
// 属性：修复检查 - 排班数据为空或加载失败时的处理
FOR ALL X WHERE isBugCondition(X) DO
  result ← loadSchedules'(X)
  ASSERT (
    (result.dates 不为空数组，至少显示日期范围内的日期按钮)
    AND (如果无排班数据，显示"暂无排班"提示)
    AND (如果加载失败，显示错误提示)
    AND (日期字符串不受时区影响，与数据库一致)
  )
END FOR
```

**保持目标** — 非 buggy 输入的行为不变：

```pascal
// 属性：保持检查
FOR ALL X WHERE NOT isBugCondition(X) DO
  ASSERT F(X) = F'(X)
  // 即：当排班数据正常存在且可正确查询时，
  // 修复后的行为与修复前完全一致
END FOR
```
