# 预约时间显示修复 — Bugfix 设计文档

## 概述

医生详情页"选择时间"区域完全为空，用户无法看到任何日期按钮和时间段选项，导致核心预约流程中断。经分析，该 bug 由四个相互关联的问题共同导致：

1. **排班数据过期**：`initDB` 生成的排班日期基于运行时刻，随时间推移已过期
2. **时区日期偏移**：`getSchedules` 和 `initDB` 中使用 `toISOString()` 在非 UTC 时区下产生日期偏移
3. **错误处理缺失**：`loadSchedules` 没有 `.catch()` 处理，云函数调用失败时静默失败
4. **空状态无提示**：无排班数据时页面显示空白，缺少用户引导

修复策略：采用最小化改动原则，分别在云函数层和前端层修复各问题，确保不影响现有正常功能。

## 术语表

- **Bug_Condition (C)**：触发 bug 的条件 — 排班数据过期、时区偏移、云函数调用失败、或无可用排班数据
- **Property (P)**：期望行为 — 日期正确显示、错误有提示、空状态有引导
- **Preservation**：不变行为 — 有效排班数据的正常显示、用户交互流程、预约跳转逻辑
- **`getSchedules`**：`cloudfunctions/getSchedules/index.js` 中的云函数，负责查询排班数据并按日期分组返回
- **`initDB`**：`cloudfunctions/initDB/index.js` 中的云函数，负责初始化数据库测试数据（含排班生成）
- **`loadSchedules`**：`miniprogram/packageA/pages/doctor-detail/doctor-detail.js` 中的方法，负责调用云函数加载排班数据
- **`formatDate`**：`miniprogram/utils/util.js` 中的工具函数，使用本地时间生成 `YYYY-MM-DD` 格式日期字符串

## Bug 详情

### Bug 条件

该 bug 在以下任一条件成立时触发：用户进入医生详情页，但由于排班数据过期、日期处理时区偏移、云函数调用失败、或所有日期均无排班，导致"选择时间"区域为空白或无法正常使用。

**形式化规约：**
```
FUNCTION isBugCondition(input)
  INPUT: input of type ScheduleQueryContext {
    doctorId: string,
    clinicId: string,
    startDate: string,        // 前端传入的起始日期 YYYY-MM-DD
    endDate: string,           // 前端传入的结束日期 YYYY-MM-DD
    dbScheduleDates: string[], // 数据库中该医生的排班日期列表
    cloudFuncTimezone: string, // 云函数运行环境时区
    networkStatus: string      // 网络状态 'ok' | 'error'
  }
  OUTPUT: boolean

  // 条件1：排班数据过期 — 数据库中的排班日期全部早于查询的 startDate
  dateExpired := ALL d IN dbScheduleDates SATISFY d < startDate

  // 条件2：时区偏移 — 云函数环境非 UTC 时，toISOString() 产生日期偏移
  //   例如 UTC+8 环境下 new Date('2025-07-15') 解析为 2025-07-14T16:00:00Z
  //   toISOString().slice(0,10) 返回 '2025-07-14' 而非 '2025-07-15'
  timezoneOffset := cloudFuncTimezone != 'UTC'
                    AND dateStringParsedViaNewDate(startDate).toISOString().slice(0,10) != startDate

  // 条件3：云函数调用失败
  networkError := networkStatus == 'error'

  // 条件4：所有日期均无排班（dates 数组中所有 status 为 'none'）
  allEmpty := NOT EXISTS d IN dbScheduleDates WHERE d >= startDate AND d <= endDate

  RETURN dateExpired OR timezoneOffset OR networkError OR allEmpty
END FUNCTION
```

### 示例

- **排班过期示例**：`initDB` 于 2025-06-01 运行，生成 2025-06-02 至 2025-06-08 的排班。用户于 2025-07-15 访问，前端查询 2025-07-15 至 2025-07-21，数据库中无匹配记录 → 日期列表全部显示"无"，时间段为空
- **时区偏移示例**：前端传入 `startDate='2025-07-15'`，云函数在 UTC+8 环境执行 `new Date('2025-07-15')` 得到 `2025-07-14T16:00:00.000Z`，`toISOString().slice(0,10)` 返回 `'2025-07-14'` → 生成的日期列表与数据库中的日期不匹配
- **网络错误示例**：云函数调用因网络超时失败，`loadSchedules` 没有 `.catch()` 处理 → `dates` 数组保持为空，页面无任何提示
- **空排班示例**：数据库中该医生在查询日期范围内确实没有排班记录 → `selectedDateIndex` 为 `-1`，时间段列表不显示，用户看到空白区域不知原因

## 期望行为

### 保持不变的行为

**不变行为：**
- 有效排班数据存在时，日期按钮和时间段列表的正常显示逻辑不变
- 用户点击有号日期按钮后切换显示时间段的交互不变
- 用户选择时间段后点击"立即预约"跳转到确认页的逻辑不变
- 用户切换坐诊医馆后重新加载排班数据的逻辑不变
- `getSchedules` 云函数的数据库查询条件和排序逻辑不变
- 日期按钮的样式（选中、禁用）和时间段的样式不变

**范围：**
所有不涉及以下场景的输入应完全不受本次修复影响：
- 排班数据过期的处理
- 日期字符串的时区转换
- 云函数调用失败的错误处理
- 无排班数据时的空状态展示

## 假设根因分析

基于代码分析，各问题的根因如下：

1. **排班数据过期 — `initDB` 的 `generateSchedules` 函数**
   - `generateSchedules` 使用 `new Date()` 获取当前时间，生成未来 1-7 天的排班
   - 排班日期使用 `date.toISOString().split('T')[0]` 生成，是一次性的静态数据
   - 随着时间推移，这些日期全部过期，`getSchedules` 查询当前未来 7 天时匹配不到任何记录
   - **根因**：`initDB` 应在每次运行时基于当前日期重新生成排班，且 `toISOString()` 存在时区问题

2. **时区日期偏移 — `getSchedules` 的日期列表构建**
   - 第 38 行：`const current = new Date(startDate)` — 将 `YYYY-MM-DD` 字符串解析为 Date 对象
   - 第 42 行：`const dateStr = current.toISOString().slice(0, 10)` — 使用 UTC 时间生成日期字符串
   - 在 UTC+8 环境下，`new Date('2025-07-15')` 被解析为 `2025-07-14T16:00:00.000Z`（UTC 时间）
   - `toISOString()` 返回 UTC 时间，`slice(0,10)` 得到 `'2025-07-14'` 而非 `'2025-07-15'`
   - **根因**：应使用本地时间方法（`getFullYear/getMonth/getDate`）而非 `toISOString()` 来生成日期字符串

3. **时区日期偏移 — `initDB` 的 `generateSchedules` 函数**（与问题2同类）
   - 第 56 行：`const dateStr = date.toISOString().split('T')[0]` — 同样使用 `toISOString()` 生成日期
   - 在非 UTC 时区下，生成的日期字符串可能偏移一天
   - **根因**：同上，应使用本地时间方法生成日期字符串

4. **空状态无提示 — 前端 `doctor-detail.js` 和 `doctor-detail.wxml`**
   - `loadSchedules` 没有 `.catch()` 处理，云函数失败时 `dates` 保持为空数组
   - `wxml` 模板中，当 `dates` 为空数组时，`date-list` 为空，不渲染任何日期按钮
   - 当 `selectedDateIndex` 为 `-1` 时，时间段列表的 `wx:if` 条件不满足，不显示
   - 没有针对"日期列表为空"的空状态提示 UI
   - **根因**：缺少错误处理和空状态 UI 组件

## 正确性属性

Property 1: Bug 条件 — 时区无关的日期字符串生成

_对于任意_ 合法的日期字符串输入（格式 `YYYY-MM-DD`），修复后的日期处理函数 SHALL 始终返回与输入一致的日期字符串，不受运行环境时区影响。即 `formatDateString(dateStr)` 的输出始终等于输入的日期部分。

**验证需求：2.2**

Property 2: Bug 条件 — 排班数据动态生成

_对于任意_ `initDB` 执行时刻，`generateSchedules` 生成的排班日期 SHALL 始终覆盖从执行时刻起未来 1-7 天的日期范围，且日期字符串格式为 `YYYY-MM-DD`，与 `getSchedules` 查询的日期格式一致。

**验证需求：2.1**

Property 3: Bug 条件 — 错误处理与空状态提示

_对于任意_ 云函数调用失败或返回空排班数据的场景，前端 SHALL 向用户显示明确的提示信息（错误提示或空状态引导），而非静默显示空白。

**验证需求：2.3, 2.4**

Property 4: 保持 — 有效排班数据的正常显示

_对于任意_ 数据库中存在有效排班数据且 `clinicId` 匹配的输入，修复后的函数 SHALL 产生与修复前完全一致的结果，包括日期列表、时间段列表、状态标记和默认选中逻辑。

**验证需求：3.1, 3.2, 3.3, 3.4**

## 修复实现

### 所需变更

假设根因分析正确，需要进行以下修改：

**文件**：`cloudfunctions/getSchedules/index.js`

**函数**：`exports.main`

**具体变更**：
1. **修复时区偏移 — 替换 `toISOString()` 为本地时间方法**
   - 将第 42 行 `const dateStr = current.toISOString().slice(0, 10)` 替换为使用 `getFullYear()`、`getMonth()`、`getDate()` 拼接日期字符串的方式
   - 提取为辅助函数 `formatDateLocal(date)` 以便复用
   - 同时修复第 43 行 `display` 字段的月份和日期获取（当前实现已使用本地时间方法，无需修改）

2. **修复 `display` 字段的月份和日期一致性**
   - 当前 `display` 使用 `current.getMonth()` 和 `current.getDate()`（本地时间），而 `date` 字段使用 `toISOString()`（UTC 时间），两者可能不一致
   - 修复后两者都使用本地时间方法，保证一致性

---

**文件**：`cloudfunctions/initDB/index.js`

**函数**：`generateSchedules`

**具体变更**：
3. **修复时区偏移 — 替换 `toISOString()` 为本地时间方法**
   - 将第 56 行 `const dateStr = date.toISOString().split('T')[0]` 替换为使用 `getFullYear()`、`getMonth()`、`getDate()` 拼接日期字符串
   - 同样提取为辅助函数 `formatDateLocal(date)`

4. **修复 `getDay()` 与日期字符串的一致性**
   - 当前 `dayOfWeek = date.getDay()` 使用本地时间，而 `dateStr` 使用 UTC 时间，在时区偏移时可能导致工作日/周末判断与日期不匹配
   - 修复后两者都使用本地时间，保证一致性

---

**文件**：`miniprogram/packageA/pages/doctor-detail/doctor-detail.js`

**函数**：`loadSchedules`

**具体变更**：
5. **添加错误处理 — 增加 `.catch()` 链**
   - 在 `api.getSchedules(...).then(...)` 后添加 `.catch()` 处理
   - 捕获错误后调用 `wx.showToast({ title: '加载排班失败，请重试', icon: 'none' })` 提示用户
   - 设置 `dates` 为空数组，并添加 `scheduleLoadFailed: true` 标记

6. **添加空状态数据标记**
   - 在 `then` 回调中，当 `dates` 为空数组或所有日期状态均为 `'none'` 时，设置 `noScheduleData: true`
   - 当有可用日期但 `findIndex` 返回 `-1`（无有号日期）时，默认选中第一个日期（`selectedDateIndex: 0`），让用户至少能看到时间段信息

---

**文件**：`miniprogram/packageA/pages/doctor-detail/doctor-detail.wxml`

**具体变更**：
7. **添加空状态 UI 提示**
   - 在日期选择区域后添加空状态提示：当 `dates` 数组为空且非加载中时，显示"暂无排班信息"提示
   - 添加加载失败提示：当 `scheduleLoadFailed` 为 `true` 时，显示"加载失败，请重试"提示

8. **添加全部无号提示**
   - 当所有日期状态均为 `'none'` 或 `'full'` 时，在时间段区域显示"该时间段暂无号源，请关注后续排班更新"

---

**文件**：`miniprogram/packageA/pages/doctor-detail/doctor-detail.wxss`

**具体变更**：
9. **添加空状态样式**
   - 为空状态提示容器添加居中、灰色文字、适当间距的样式

## 测试策略

### 验证方法

测试策略分两阶段：首先在未修复代码上复现 bug（探索性测试），然后验证修复的正确性和行为保持。

### 探索性 Bug 条件检查

**目标**：在实施修复之前，复现 bug 并确认根因分析。如果复现结果与假设不符，需要重新分析。

**测试计划**：编写测试模拟各种触发条件，在未修复代码上运行以观察失败模式。

**测试用例**：
1. **时区偏移测试**：构造日期字符串 `'2025-07-15'`，使用 `new Date()` 解析后调用 `toISOString().slice(0,10)`，验证在 UTC+8 环境下是否返回 `'2025-07-14'`（预期在未修复代码上失败）
2. **排班过期测试**：模拟 `initDB` 在过去日期运行后，调用 `getSchedules` 查询当前日期范围，验证返回空结果（预期在未修复代码上失败）
3. **错误处理测试**：模拟 `api.getSchedules` 抛出异常，验证 `loadSchedules` 是否有错误处理（预期在未修复代码上失败 — 无 catch）
4. **空状态 UI 测试**：当 `dates` 为空数组时，验证页面是否显示提示信息（预期在未修复代码上失败 — 无提示）

**预期反例**：
- `toISOString().slice(0,10)` 在非 UTC 时区下返回偏移的日期字符串
- 可能原因：`new Date('YYYY-MM-DD')` 按 UTC 解析，但 `toISOString()` 也返回 UTC，在某些环境下 `new Date` 的解析行为不一致

### 修复检查

**目标**：验证对于所有触发 bug 条件的输入，修复后的函数产生正确行为。

**伪代码：**
```
FOR ALL input WHERE isBugCondition(input) DO
  result := getSchedules_fixed(input)
  ASSERT (
    result.dates 中的日期字符串与 input.startDate 到 input.endDate 范围一致
    AND 日期字符串格式为 YYYY-MM-DD
    AND 日期字符串不受时区影响
  )
END FOR

FOR ALL errorInput WHERE networkError(errorInput) DO
  result := loadSchedules_fixed(errorInput)
  ASSERT (
    用户收到错误提示
    AND 页面不显示空白
  )
END FOR
```

### 保持检查

**目标**：验证对于所有不触发 bug 条件的输入，修复后的函数与原函数产生相同结果。

**伪代码：**
```
FOR ALL input WHERE NOT isBugCondition(input) DO
  ASSERT getSchedules_original(input) = getSchedules_fixed(input)
END FOR
```

**测试方法**：推荐使用属性测试（Property-Based Testing）进行保持检查，因为：
- 自动生成大量测试用例覆盖输入域
- 捕获手动单元测试可能遗漏的边界情况
- 对非 buggy 输入的行为不变提供强保证

**测试计划**：先在未修复代码上观察正常排班数据的查询行为，然后编写属性测试验证修复后行为一致。

**测试用例**：
1. **正常排班显示保持**：验证有效排班数据存在时，修复后返回的 `dates` 数组结构、内容与修复前完全一致
2. **日期选择交互保持**：验证用户点击有号日期后，时间段列表正确切换显示
3. **预约跳转保持**：验证选择时间段后点击"立即预约"，跳转参数（doctorId、clinicId、scheduleId、date、timeSlot）正确
4. **医馆切换保持**：验证切换坐诊医馆后，排班数据正确重新加载

### 单元测试

- 测试 `formatDateLocal` 辅助函数：验证各种日期输入返回正确的 `YYYY-MM-DD` 字符串
- 测试 `getSchedules` 日期列表构建：验证生成的日期范围与输入的 startDate/endDate 一致
- 测试 `generateSchedules` 日期生成：验证生成的排班日期覆盖未来 1-7 天
- 测试 `loadSchedules` 错误处理：模拟云函数失败，验证错误提示逻辑
- 测试空状态判断逻辑：验证 `noScheduleData` 标记在各种场景下的正确性

### 属性测试

- 对任意合法日期字符串（`YYYY-MM-DD` 格式），`formatDateLocal(new Date(dateStr))` 应返回与 `dateStr` 一致的结果（时区无关性属性）
- 对任意有效排班数据集，`getSchedules` 修复前后返回的 `dates` 数组应完全一致（保持属性）
- 对任意 `startDate` 和 `endDate` 组合，生成的日期列表应恰好覆盖 `[startDate, endDate]` 范围内的每一天（完整性属性）

### 集成测试

- 端到端测试：从进入医生详情页到选择时间段到跳转预约确认页的完整流程
- 空数据场景测试：数据库无排班数据时，验证空状态提示正确显示
- 错误恢复测试：云函数调用失败后，验证错误提示显示且页面不崩溃
- 医馆切换测试：切换医馆后验证排班数据正确刷新
