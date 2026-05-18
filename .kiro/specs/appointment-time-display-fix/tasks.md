# 实施计划

- [x] 1. 编写 Bug 条件探索性测试（修复前）
  - **Property 1: Bug Condition** — 时区偏移导致日期字符串不一致
  - **重要**：此属性测试必须在实施修复之前编写和运行
  - **目标**：复现 bug，确认根因分析正确，发现反例证明 bug 存在
  - **Scoped PBT 方法**：针对 `toISOString().slice(0, 10)` 在非 UTC 时区下的日期偏移问题
  - 提取 `getSchedules/index.js` 中第 42 行的日期生成逻辑为可测试的纯函数
  - 提取 `initDB/index.js` 中第 56 行 `generateSchedules` 的日期生成逻辑为可测试的纯函数
  - 编写属性测试：对于任意合法日期字符串 `YYYY-MM-DD`，使用 `new Date(dateStr)` 解析后调用 `toISOString().slice(0, 10)` 应返回与原始 `dateStr` 一致的结果
  - 编写属性测试：对于任意 `startDate` 和天数偏移 `i`（1-7），`generateSchedules` 中 `date.toISOString().split('T')[0]` 应返回正确的本地日期
  - 在未修复代码上运行测试 — **预期失败**（确认 bug 存在）
  - 记录发现的反例（如 `new Date('2025-07-15').toISOString().slice(0,10)` 在 UTC+8 下返回 `'2025-07-14'`）
  - 测试完成后标记任务完成，即使测试失败也标记完成（失败是预期的）
  - _Requirements: 1.2, 2.2_

- [x] 2. 编写保持性属性测试（修复前）
  - **Property 2: Preservation** — 有效排班数据的正常显示保持
  - **重要**：遵循观察优先方法论
  - **观察**：在未修复代码上运行以下场景，记录实际输出：
    - 观察：当数据库中有匹配的排班数据时，`getSchedules` 返回的 `dates` 数组结构（date、display、weekday、status、timeSlots）
    - 观察：当有可用排班时，`findIndex(d => d.status === 'available')` 返回正确的索引
    - 观察：日期列表构建逻辑对于连续日期范围的遍历行为（`current.setDate(current.getDate() + 1)` 的递增逻辑）
  - 编写属性测试：对于任意有效排班数据集（`dbScheduleDates` 中有日期在 `[startDate, endDate]` 范围内），`getSchedules` 的日期分组逻辑、状态判断逻辑（`none`/`available`/`full`）、时间段排序应与修复前一致
  - 编写属性测试：对于任意 `startDate` 和 `endDate` 组合，生成的日期列表应恰好覆盖 `[startDate, endDate]` 范围内的每一天，且 `display` 和 `weekday` 字段正确
  - 在未修复代码上运行测试 — **预期通过**（确认基线行为）
  - 测试完成后标记任务完成
  - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 3. 修复预约时间显示 bug

  - [x] 3.1 修复 `getSchedules` 云函数的时区偏移问题
    - 在 `cloudfunctions/getSchedules/index.js` 中添加 `formatDateLocal(date)` 辅助函数
    - 使用 `date.getFullYear()`、`(date.getMonth()+1).toString().padStart(2,'0')`、`date.getDate().toString().padStart(2,'0')` 拼接日期字符串
    - 将第 42 行 `current.toISOString().slice(0, 10)` 替换为 `formatDateLocal(current)`
    - 确保 `display` 字段和 `date` 字段使用一致的本地时间方法
    - _Bug_Condition: isBugCondition(input) where cloudFuncTimezone != 'UTC' AND toISOString() 产生日期偏移_
    - _Expected_Behavior: formatDateLocal(new Date(dateStr)) 始终返回与 dateStr 一致的结果_
    - _Preservation: 有效排班数据的日期分组、状态判断、时间段排序逻辑不变_
    - _Requirements: 1.2, 2.2, 3.1_

  - [x] 3.2 修复 `initDB` 中 `generateSchedules` 的时区偏移问题
    - 在 `cloudfunctions/initDB/index.js` 中添加 `formatDateLocal(date)` 辅助函数
    - 将第 56 行 `date.toISOString().split('T')[0]` 替换为 `formatDateLocal(date)`
    - 确保 `dayOfWeek = date.getDay()` 与日期字符串使用一致的本地时间
    - _Bug_Condition: isBugCondition(input) where toISOString() 在非 UTC 时区下产生日期偏移_
    - _Expected_Behavior: generateSchedules 生成的日期字符串始终为本地日期，与 getSchedules 查询格式一致_
    - _Preservation: 排班时间段分配逻辑（工作日/周末）不变_
    - _Requirements: 1.2, 2.1, 2.2_

  - [x] 3.3 添加 `loadSchedules` 错误处理和空状态标记
    - 在 `miniprogram/packageA/pages/doctor-detail/doctor-detail.js` 的 `loadSchedules` 方法中：
    - 在 `.then()` 后添加 `.catch()` 链，捕获错误后调用 `wx.showToast({ title: '加载排班失败，请重试', icon: 'none' })`
    - 在 `.catch()` 中设置 `this.setData({ dates: [], selectedDateIndex: -1, scheduleLoadFailed: true })`
    - 在 `.then()` 回调中，当 `dates` 为空数组或所有日期状态均为 `'none'` 时，设置 `noScheduleData: true`
    - 当 `findIndex` 返回 `-1` 且 `dates` 不为空时，默认选中第一个日期（`selectedDateIndex: 0`）
    - 在 `data` 初始化中添加 `scheduleLoadFailed: false` 和 `noScheduleData: false`
    - _Bug_Condition: isBugCondition(input) where networkStatus == 'error' OR allEmpty_
    - _Expected_Behavior: 用户收到错误提示或空状态引导，页面不显示空白_
    - _Preservation: 有效排班数据的加载和显示逻辑不变_
    - _Requirements: 1.3, 1.4, 2.3, 2.4, 3.1_

  - [x] 3.4 添加空状态 UI 提示和样式
    - 在 `miniprogram/packageA/pages/doctor-detail/doctor-detail.wxml` 中：
    - 在日期选择 `scroll-view` 后添加空状态提示：`wx:if="{{dates.length === 0 && !loading && !scheduleLoadFailed}}"` 显示"暂无排班信息"
    - 添加加载失败提示：`wx:if="{{scheduleLoadFailed}}"` 显示"加载排班失败，请重试"
    - 在时间段区域添加全部无号提示：当所有日期状态均为 `'none'` 或 `'full'` 时显示"该时间段暂无号源，请关注后续排班更新"
    - 在 `miniprogram/packageA/pages/doctor-detail/doctor-detail.wxss` 中：
    - 添加 `.empty-schedule-tip` 样式：居中对齐、灰色文字（`color: #999`）、适当内边距（`padding: 60rpx 0`）
    - 添加 `.error-tip` 样式：居中对齐、红色文字（`color: #E64340`）、适当内边距
    - _Bug_Condition: isBugCondition(input) where allEmpty OR networkError_
    - _Expected_Behavior: 空状态和错误状态有明确的视觉提示_
    - _Preservation: 有排班数据时的 UI 显示不变_
    - _Requirements: 1.3, 1.4, 2.3, 2.4_

  - [x] 3.5 验证 Bug 条件探索性测试现在通过
    - **Property 1: Expected Behavior** — 时区无关的日期字符串生成
    - **重要**：重新运行任务 1 中编写的同一测试 — 不要编写新测试
    - 任务 1 中的测试编码了期望行为，当测试通过时确认期望行为已满足
    - 运行 Bug 条件探索性测试
    - **预期结果**：测试通过（确认 bug 已修复）
    - _Requirements: 2.2_

  - [x] 3.6 验证保持性属性测试仍然通过
    - **Property 2: Preservation** — 有效排班数据的正常显示保持
    - **重要**：重新运行任务 2 中编写的同一测试 — 不要编写新测试
    - 运行保持性属性测试
    - **预期结果**：测试通过（确认无回归）
    - 确认所有测试在修复后仍然通过
    - _Requirements: 3.1, 3.2, 3.3, 3.4_

- [x] 4. 检查点 — 确保所有测试通过
  - 运行所有测试（Bug 条件测试 + 保持性测试 + 单元测试）
  - 确保所有测试通过，如有问题请咨询用户
  - 验证修复不影响现有功能
