/**
 * Bug 条件探索性属性测试 — 时区偏移导致日期字符串不一致
 * 
 * **Validates: Requirements 1.2, 2.2**
 * 
 * 目标：在修复前运行，复现 bug，确认根因分析正确。
 * 预期：测试失败（确认 bug 存在）。
 * 
 * Bug 描述：
 * - getSchedules/index.js 第 42 行：current.toISOString().slice(0, 10)
 * - initDB/index.js 第 56 行：date.toISOString().split('T')[0]
 * 
 * 根因：toISOString() 返回 UTC 时间字符串，当 Date 对象表示的本地时间
 * 与 UTC 时间跨越日期边界时，toISOString().slice(0,10) 返回的日期
 * 与本地日期不一致。
 * 
 * 关键场景：
 * 1. initDB 中 new Date() 获取当前本地时间，通过 setDate() 偏移后，
 *    toISOString() 可能返回前一天的日期（当本地时间在 00:00-08:00 之间，UTC+8）
 * 2. getSchedules 中虽然 new Date('YYYY-MM-DD') 按 UTC 解析，
 *    但 setDate() 后的行为依赖于 Date 内部的 UTC 时间戳
 * 
 * 测试需要在 TZ=Asia/Shanghai 环境下运行。
 */

const fc = require('fast-check')
const { formatDateBuggy: getSchedulesFormatDate, buildDateListBuggy, formatDateLocal: getSchedulesFormatDateFixed } = require('../getSchedules/dateUtils')
const { formatDateBuggy: initDBFormatDate, generateScheduleDatesBuggy, formatDateLocal: initDBFormatDateFixed, generateScheduleDateFixed } = require('../initDB/dateUtils')

describe('Bug Condition: 时区偏移导致日期字符串不一致', () => {

  /**
   * Property 1.1: getSchedules 日期列表构建 — date 字段与 display 字段一致性
   * 
   * **Validates: Requirements 1.2, 2.2**
   * 
   * 模拟 getSchedules/index.js 中的实际逻辑：
   *   const current = new Date(startDate)   // 第 38 行
   *   while (current <= end) {
   *     const dateStr = current.toISOString().slice(0, 10)  // 第 42 行 — date 字段
   *     display: (current.getMonth() + 1) + '-' + current.getDate() // 第 43 行 — display 字段
   *     weekday: weekDays[current.getDay()]  // 第 44 行 — weekday 字段
   *     current.setDate(current.getDate() + 1) // 第 53 行
   *   }
   * 
   * Bug: date 字段使用 toISOString()（UTC 时间），而 display 和 weekday 使用
   * getMonth()/getDate()/getDay()（本地时间）。在非 UTC 时区下，
   * 当 UTC 时间和本地时间跨越日期边界时，date 和 display 会不一致。
   * 
   * 例如 UTC+8 下，new Date('2025-01-01') 解析为 UTC 2025-01-01T00:00:00Z，
   * 本地时间为 2025-01-01 08:00。此时 date='2025-01-01', display='01-01'，一致。
   * 但如果 Date 对象的 UTC 时间在前一天（如通过本地时间构造），就会不一致。
   * 
   * 这个测试验证：对于任意本地时间创建的 Date 对象（模拟云函数运行时环境），
   * toISOString().slice(0,10) 的日期部分应与 getMonth()/getDate() 一致。
   */
  test('getSchedules: date 字段(toISOString)与 display 字段(getMonth/getDate)应一致', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2020, max: 2030 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 28 }),
        fc.integer({ min: 0, max: 23 }),  // hour
        fc.integer({ min: 0, max: 59 }),  // minute
        (year, month, day, hour, minute) => {
          // 模拟云函数环境中的 Date 对象（本地时间）
          // 在实际场景中，如果前端传入的 startDate 被解析为本地时间，
          // 或者 Date 对象经过 setDate() 修改后变为本地时间表示，
          // 就会出现 date 字段和 display 字段不一致的问题。
          const current = new Date(year, month - 1, day, hour, minute)
          
          // getSchedules 第 42 行：date 字段
          const dateStr = current.toISOString().slice(0, 10)
          
          // getSchedules 第 43 行：display 字段
          const displayMonth = (current.getMonth() + 1).toString().padStart(2, '0')
          const displayDay = current.getDate().toString().padStart(2, '0')
          const display = `${displayMonth}-${displayDay}`
          
          // getSchedules 第 44 行：weekday 字段
          const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
          const weekday = weekDays[current.getDay()]
          
          // 从 dateStr 中提取月-日部分
          const dateDisplay = dateStr.slice(5) // 'MM-DD'
          
          // 断言：date 字段的月-日部分应与 display 字段一致
          // 在非 UTC 时区下，当本地时间在 00:00-08:00（UTC+8），
          // toISOString() 返回前一天的日期，而 getMonth()/getDate() 返回当天
          expect(dateDisplay).toBe(display)
          
          // 断言：weekday 应与 date 字段对应的星期一致
          const dateFromStr = new Date(dateStr + 'T12:00:00') // 用中午避免时区问题
          const expectedWeekday = weekDays[dateFromStr.getDay()]
          expect(weekday).toBe(expectedWeekday)
        }
      ),
      { numRuns: 200 }
    )
  })

  /**
   * Property 1.2: initDB generateSchedules — toISOString() 与本地日期一致性
   * 
   * **Validates: Requirements 1.2, 2.2**
   * 
   * 模拟 initDB/index.js 中 generateSchedules 的实际逻辑：
   *   const today = new Date()                    // 使用当前本地时间
   *   const date = new Date(today)                // 复制
   *   date.setDate(today.getDate() + i)           // 偏移 i 天
   *   const dateStr = date.toISOString().split('T')[0]  // 第 56 行
   *   const dayOfWeek = date.getDay()             // 第 57 行
   * 
   * 关键：new Date() 创建的是本地时间对象。在 UTC+8 下，
   * 如果当前本地时间是 2025-07-15 02:00 (即 UTC 2025-07-14 18:00)，
   * 那么 toISOString() 返回 '2025-07-14'，而 getDate() 返回 15。
   * 
   * 这意味着 dateStr 和 dayOfWeek 可能对应不同的日期！
   */
  test('initDB generateSchedules: 本地时间创建的 Date 经 toISOString() 应与本地日期一致', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2020, max: 2030 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 28 }),
        fc.integer({ min: 0, max: 23 }),  // hour — 关键：不同小时会影响 UTC 日期
        fc.integer({ min: 0, max: 59 }),  // minute
        fc.integer({ min: 1, max: 7 }),   // daysToAdd
        (year, month, day, hour, minute, daysToAdd) => {
          // 模拟 initDB 中 new Date() 获取当前时间的场景
          // 使用本地时间构造（而非 UTC 字符串解析）
          const today = new Date(year, month - 1, day, hour, minute)
          
          // 模拟 generateSchedules 的逻辑
          const date = new Date(today)
          date.setDate(today.getDate() + daysToAdd)
          
          // buggy: toISOString().split('T')[0]
          const isoDateStr = date.toISOString().split('T')[0]
          
          // 正确的本地日期
          const localYear = date.getFullYear()
          const localMonth = String(date.getMonth() + 1).padStart(2, '0')
          const localDay = String(date.getDate()).padStart(2, '0')
          const localDateStr = `${localYear}-${localMonth}-${localDay}`
          
          // dayOfWeek 使用 getDay()（本地时间），应与 dateStr 对应的日期一致
          const dayOfWeek = date.getDay()
          const expectedDayOfWeek = new Date(localYear, date.getMonth(), date.getDate()).getDay()
          
          // 断言1：toISOString() 日期应与本地日期一致
          expect(isoDateStr).toBe(localDateStr)
          
          // 断言2：dayOfWeek 应与本地日期的星期一致
          expect(dayOfWeek).toBe(expectedDayOfWeek)
        }
      ),
      { numRuns: 200 }
    )
  })
})


// ============================================================
// 修复验证：使用 formatDateLocal 替代 toISOString()
// ============================================================

describe('Expected Behavior (修复后): formatDateLocal 时区无关的日期字符串生成', () => {

  /**
   * Property 1.1 (修复版): getSchedules — date 字段与 display 字段一致性
   * 
   * **Validates: Requirements 2.2**
   * 
   * 与上面 buggy 版本的测试相同的属性，但使用 formatDateLocal 替代 toISOString()。
   * 修复后，date 字段和 display 字段都使用本地时间方法，保证一致性。
   * 
   * 预期：测试通过（确认 bug 已修复）
   */
  test('getSchedules (修复后): date 字段(formatDateLocal)与 display 字段(getMonth/getDate)应一致', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2020, max: 2030 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 28 }),
        fc.integer({ min: 0, max: 23 }),  // hour
        fc.integer({ min: 0, max: 59 }),  // minute
        (year, month, day, hour, minute) => {
          const current = new Date(year, month - 1, day, hour, minute)
          
          // 修复后：使用 formatDateLocal 替代 toISOString()
          const dateStr = getSchedulesFormatDateFixed(current)
          
          // display 字段（本地时间方法，与修复前相同）
          const displayMonth = (current.getMonth() + 1).toString().padStart(2, '0')
          const displayDay = current.getDate().toString().padStart(2, '0')
          const display = `${displayMonth}-${displayDay}`
          
          // weekday 字段（本地时间方法，与修复前相同）
          const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']
          const weekday = weekDays[current.getDay()]
          
          // 从 dateStr 中提取月-日部分
          const dateDisplay = dateStr.slice(5) // 'MM-DD'
          
          // 断言：date 字段的月-日部分应与 display 字段一致
          expect(dateDisplay).toBe(display)
          
          // 断言：weekday 应与 date 字段对应的星期一致
          const dateFromStr = new Date(dateStr + 'T12:00:00')
          const expectedWeekday = weekDays[dateFromStr.getDay()]
          expect(weekday).toBe(expectedWeekday)
        }
      ),
      { numRuns: 200 }
    )
  })

  /**
   * Property 1.2 (修复版): initDB generateSchedules — formatDateLocal 与本地日期一致性
   * 
   * **Validates: Requirements 2.2**
   * 
   * 与上面 buggy 版本的测试相同的属性，但使用 formatDateLocal 替代 toISOString()。
   * 修复后，dateStr 和 dayOfWeek 都使用本地时间方法，保证一致性。
   * 
   * 预期：测试通过（确认 bug 已修复）
   */
  test('initDB generateSchedules (修复后): formatDateLocal 生成的日期与本地日期一致', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2020, max: 2030 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 28 }),
        fc.integer({ min: 0, max: 23 }),  // hour
        fc.integer({ min: 0, max: 59 }),  // minute
        fc.integer({ min: 1, max: 7 }),   // daysToAdd
        (year, month, day, hour, minute, daysToAdd) => {
          const today = new Date(year, month - 1, day, hour, minute)
          
          // 模拟 generateSchedules 的逻辑
          const date = new Date(today)
          date.setDate(today.getDate() + daysToAdd)
          
          // 修复后：使用 formatDateLocal 替代 toISOString()
          const fixedDateStr = initDBFormatDateFixed(date)
          
          // 正确的本地日期
          const localYear = date.getFullYear()
          const localMonth = String(date.getMonth() + 1).padStart(2, '0')
          const localDay = String(date.getDate()).padStart(2, '0')
          const localDateStr = `${localYear}-${localMonth}-${localDay}`
          
          // dayOfWeek 使用 getDay()（本地时间）
          const dayOfWeek = date.getDay()
          const expectedDayOfWeek = new Date(localYear, date.getMonth(), date.getDate()).getDay()
          
          // 断言1：formatDateLocal 日期应与本地日期一致
          expect(fixedDateStr).toBe(localDateStr)
          
          // 断言2：dayOfWeek 应与本地日期的星期一致
          expect(dayOfWeek).toBe(expectedDayOfWeek)
        }
      ),
      { numRuns: 200 }
    )
  })

  /**
   * Property 1.3 (修复版): generateScheduleDateFixed — 完整的修复后函数验证
   * 
   * **Validates: Requirements 2.2**
   * 
   * 使用修复后的 generateScheduleDateFixed 函数，验证生成的日期字符串
   * 始终与本地日期一致，且 dayOfWeek 正确。
   */
  test('generateScheduleDateFixed: 生成的日期字符串与本地日期一致', () => {
    fc.assert(
      fc.property(
        fc.integer({ min: 2020, max: 2030 }),
        fc.integer({ min: 1, max: 12 }),
        fc.integer({ min: 1, max: 28 }),
        fc.integer({ min: 0, max: 23 }),
        fc.integer({ min: 0, max: 59 }),
        fc.integer({ min: 1, max: 7 }),   // daysCount
        (year, month, day, hour, minute, daysCount) => {
          const baseDate = new Date(year, month - 1, day, hour, minute)
          const results = generateScheduleDateFixed(baseDate, daysCount)
          
          expect(results).toHaveLength(daysCount)
          
          results.forEach((result, i) => {
            // 重新计算预期的本地日期
            const expected = new Date(baseDate)
            expected.setDate(baseDate.getDate() + (i + 1))
            
            const expectedYear = expected.getFullYear()
            const expectedMonth = String(expected.getMonth() + 1).padStart(2, '0')
            const expectedDay = String(expected.getDate()).padStart(2, '0')
            const expectedDateStr = `${expectedYear}-${expectedMonth}-${expectedDay}`
            
            // dateStr 应与本地日期一致
            expect(result.dateStr).toBe(expectedDateStr)
            
            // dayOfWeek 应与本地日期的星期一致
            expect(result.dayOfWeek).toBe(expected.getDay())
          })
        }
      ),
      { numRuns: 200 }
    )
  })
})
