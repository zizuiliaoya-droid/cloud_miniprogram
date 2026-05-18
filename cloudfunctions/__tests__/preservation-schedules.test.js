/**
 * 保持性属性测试 — 有效排班数据的正常显示保持
 * 
 * **Validates: Requirements 3.1, 3.2, 3.3, 3.4**
 * 
 * 目标：在修复前运行，确认基线行为正确。修复后重新运行，确认无回归。
 * 预期：测试通过（修复前后均通过）。
 * 
 * 测试策略：
 * - 提取 getSchedules 中的核心业务逻辑为纯函数
 * - 使用 fast-check 生成任意有效排班数据集
 * - 验证日期分组、状态判断、时间段排序、日期列表构建的正确性
 * 
 * 注意：保持性测试使用 UTC 日期字符串（YYYY-MM-DD 格式，通过 new Date() 解析为 UTC），
 * 在此场景下 toISOString() 不会产生偏移，因此测试在修复前后均应通过。
 */

const fc = require('fast-check')
const {
  groupSchedulesByDate,
  determineDateStatus,
  buildDateListWithSchedules
} = require('../getSchedules/dateUtils')

// ============================================================
// 辅助：生成器
// ============================================================

/**
 * 生成合法的日期字符串 YYYY-MM-DD（限定在合理范围内）
 * 使用整数生成器避免 fc.date() 可能产生的 NaN 问题
 */
const dateStringArb = fc.tuple(
  fc.integer({ min: 2020, max: 2030 }),
  fc.integer({ min: 1, max: 12 }),
  fc.integer({ min: 1, max: 28 }) // 限制到 28 避免月末溢出
).map(([y, m, d]) => {
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`
})

/**
 * 生成有序的 startDate/endDate 对（endDate >= startDate，间隔 0-14 天）
 */
const dateRangeArb = fc.tuple(dateStringArb, fc.integer({ min: 0, max: 14 })).map(([start, days]) => {
  const startD = new Date(start + 'T00:00:00Z')
  const endD = new Date(startD)
  endD.setUTCDate(endD.getUTCDate() + days)
  const endStr = `${endD.getUTCFullYear()}-${String(endD.getUTCMonth() + 1).padStart(2, '0')}-${String(endD.getUTCDate()).padStart(2, '0')}`
  return { startDate: start, endDate: endStr, days }
})

/**
 * 生成时间段字符串（HH:MM-HH:MM 格式）
 */
const timeSlotArb = fc.tuple(
  fc.integer({ min: 8, max: 16 }),
  fc.constantFrom(0, 30)
).map(([hour, minute]) => {
  const start = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`
  const endMinute = minute + 30
  const endHour = endMinute >= 60 ? hour + 1 : hour
  const endMin = endMinute >= 60 ? endMinute - 60 : endMinute
  return `${start}-${String(endHour).padStart(2, '0')}:${String(endMin).padStart(2, '0')}`
})

/**
 * 生成单条排班记录
 */
const scheduleRecordArb = (dateStr) => fc.record({
  _id: fc.uuid(),
  date: fc.constant(dateStr),
  timeSlot: timeSlotArb,
  booked: fc.integer({ min: 0, max: 5 }),
  capacity: fc.integer({ min: 1, max: 5 })
})

/**
 * 生成一组排班记录（在给定日期范围内）
 */
function schedulesInRangeArb(startDate, endDate) {
  // 计算范围内的所有日期
  const allDates = []
  const current = new Date(startDate + 'T00:00:00Z')
  const end = new Date(endDate + 'T00:00:00Z')
  while (current <= end) {
    const y = current.getUTCFullYear()
    const m = String(current.getUTCMonth() + 1).padStart(2, '0')
    const d = String(current.getUTCDate()).padStart(2, '0')
    allDates.push(`${y}-${m}-${d}`)
    current.setUTCDate(current.getUTCDate() + 1)
  }

  if (allDates.length === 0) return fc.constant([])

  // 为每个日期生成 0-6 条排班记录
  return fc.tuple(
    ...allDates.map(dateStr =>
      fc.array(scheduleRecordArb(dateStr), { minLength: 0, maxLength: 6 })
    )
  ).map(arrays => arrays.flat())
}

// ============================================================
// 观察记录（在测试前先运行观察，记录实际输出）
// ============================================================

describe('观察：未修复代码的基线行为', () => {
  test('观察：当数据库中有匹配排班数据时，getSchedules 返回的 dates 数组结构', () => {
    const schedules = [
      { _id: 'sch1', date: '2025-07-15', timeSlot: '08:00-08:30', booked: 0, capacity: 1 },
      { _id: 'sch2', date: '2025-07-15', timeSlot: '08:30-09:00', booked: 1, capacity: 1 },
      { _id: 'sch3', date: '2025-07-16', timeSlot: '09:00-09:30', booked: 0, capacity: 2 }
    ]
    const dateMap = groupSchedulesByDate(schedules)
    const dates = buildDateListWithSchedules('2025-07-15', '2025-07-17', dateMap)

    // 观察记录：dates 数组结构
    expect(dates).toHaveLength(3)
    expect(dates[0]).toEqual(expect.objectContaining({
      date: '2025-07-15',
      display: expect.stringMatching(/^\d{2}-\d{2}$/),
      weekday: expect.stringMatching(/^周[日一二三四五六]$/),
      status: expect.stringMatching(/^(none|available|full)$/),
      timeSlots: expect.any(Array)
    }))

    // 观察：2025-07-15 有 2 个时间段，其中 1 个可用 → status = 'available'
    expect(dates[0].status).toBe('available')
    expect(dates[0].timeSlots).toHaveLength(2)
    expect(dates[0].timeSlots[0].available).toBe(true)
    expect(dates[0].timeSlots[1].available).toBe(false)

    // 观察：2025-07-16 有 1 个时间段，可用 → status = 'available'
    expect(dates[1].status).toBe('available')

    // 观察：2025-07-17 无排班 → status = 'none'
    expect(dates[2].status).toBe('none')
    expect(dates[2].timeSlots).toHaveLength(0)
  })

  test('观察：findIndex(d => d.status === "available") 返回正确的索引', () => {
    const schedules = [
      { _id: 'sch1', date: '2025-07-15', timeSlot: '08:00-08:30', booked: 1, capacity: 1 },
      { _id: 'sch2', date: '2025-07-16', timeSlot: '09:00-09:30', booked: 0, capacity: 1 }
    ]
    const dateMap = groupSchedulesByDate(schedules)
    const dates = buildDateListWithSchedules('2025-07-15', '2025-07-17', dateMap)

    // 观察：第一个 available 日期的索引
    const firstAvailableIdx = dates.findIndex(d => d.status === 'available')
    expect(firstAvailableIdx).toBe(1) // 2025-07-16 是第一个有号的日期
  })

  test('观察：日期列表构建对连续日期范围的遍历行为', () => {
    const dateMap = {}
    const dates = buildDateListWithSchedules('2025-07-15', '2025-07-18', dateMap)

    // 观察：应生成 4 天的日期列表
    expect(dates).toHaveLength(4)
    expect(dates.map(d => d.date)).toEqual([
      '2025-07-15', '2025-07-16', '2025-07-17', '2025-07-18'
    ])
  })
})

// ============================================================
// Property 2.1: 日期分组、状态判断、时间段排序保持
// ============================================================

describe('Property 2.1: 日期分组逻辑、状态判断逻辑、时间段保持', () => {

  /**
   * **Validates: Requirements 3.1**
   * 
   * 对于任意有效排班数据集，groupSchedulesByDate 的分组逻辑应正确：
   * - 同一日期的排班记录被分到同一组
   * - 每条记录的 available 状态正确（booked < capacity → true）
   */
  test('groupSchedulesByDate: 同一日期的记录被正确分组，available 状态正确', () => {
    const dateStr = '2025-07-15'
    fc.assert(
      fc.property(
        fc.array(scheduleRecordArb(dateStr), { minLength: 1, maxLength: 10 }),
        (schedules) => {
          const dateMap = groupSchedulesByDate(schedules)

          // 所有记录应在同一个日期 key 下
          expect(Object.keys(dateMap)).toEqual([dateStr])
          expect(dateMap[dateStr]).toHaveLength(schedules.length)

          // 每条记录的 available 状态应正确
          dateMap[dateStr].forEach((slot, i) => {
            const original = schedules[i]
            const booked = original.bookedSlots !== undefined ? original.bookedSlots : (original.booked || 0)
            const total = original.totalSlots !== undefined ? original.totalSlots : (original.capacity || 1)
            expect(slot.available).toBe(booked < total)
            expect(slot._id).toBe(original._id)
            expect(slot.timeSlot).toBe(original.timeSlot)
          })
        }
      ),
      { numRuns: 100 }
    )
  })

  /**
   * **Validates: Requirements 3.1**
   * 
   * 对于任意时间段数组，determineDateStatus 的状态判断应正确：
   * - 空数组 → 'none'
   * - 至少一个 available=true → 'available'
   * - 全部 available=false → 'full'
   */
  test('determineDateStatus: 状态判断逻辑正确', () => {
    fc.assert(
      fc.property(
        fc.array(
          fc.record({
            _id: fc.uuid(),
            timeSlot: timeSlotArb,
            available: fc.boolean()
          }),
          { minLength: 0, maxLength: 10 }
        ),
        (timeSlots) => {
          const status = determineDateStatus(timeSlots)

          if (timeSlots.length === 0) {
            expect(status).toBe('none')
          } else if (timeSlots.some(s => s.available)) {
            expect(status).toBe('available')
          } else {
            expect(status).toBe('full')
          }
        }
      ),
      { numRuns: 200 }
    )
  })

  /**
   * **Validates: Requirements 3.1**
   * 
   * 对于任意有效排班数据集，buildDateListWithSchedules 中每个日期的 status
   * 应与 determineDateStatus 的结果一致。
   */
  test('buildDateListWithSchedules: 每个日期的 status 与 determineDateStatus 一致', () => {
    fc.assert(
      fc.property(
        dateRangeArb,
        (range) => {
          // 生成一些排班数据
          const schedules = []
          const current = new Date(range.startDate + 'T00:00:00Z')
          const end = new Date(range.endDate + 'T00:00:00Z')
          let dayIdx = 0
          while (current <= end) {
            const y = current.getUTCFullYear()
            const m = String(current.getUTCMonth() + 1).padStart(2, '0')
            const d = String(current.getUTCDate()).padStart(2, '0')
            const dateStr = `${y}-${m}-${d}`
            // 交替生成有排班/无排班的日期
            if (dayIdx % 3 !== 2) {
              schedules.push({
                _id: `sch-${dateStr}-1`,
                date: dateStr,
                timeSlot: '08:00-08:30',
                booked: dayIdx % 2 === 0 ? 0 : 1,
                capacity: 1
              })
            }
            current.setUTCDate(current.getUTCDate() + 1)
            dayIdx++
          }

          const dateMap = groupSchedulesByDate(schedules)
          const dates = buildDateListWithSchedules(range.startDate, range.endDate, dateMap)

          dates.forEach(dateEntry => {
            const expectedStatus = determineDateStatus(dateEntry.timeSlots)
            expect(dateEntry.status).toBe(expectedStatus)
          })
        }
      ),
      { numRuns: 100 }
    )
  })
})

// ============================================================
// Property 2.2: 日期列表覆盖完整性、display 和 weekday 正确性
// ============================================================

describe('Property 2.2: 日期列表覆盖 [startDate, endDate] 范围，display/weekday 正确', () => {

  /**
   * **Validates: Requirements 3.1, 3.2**
   * 
   * 对于任意 startDate 和 endDate 组合，生成的日期列表应恰好覆盖
   * [startDate, endDate] 范围内的每一天。
   */
  test('日期列表恰好覆盖 [startDate, endDate] 范围内的每一天', () => {
    fc.assert(
      fc.property(
        dateRangeArb,
        (range) => {
          const dateMap = {} // 空排班，只测日期覆盖
          const dates = buildDateListWithSchedules(range.startDate, range.endDate, dateMap)

          // 计算预期天数
          const startMs = new Date(range.startDate + 'T00:00:00Z').getTime()
          const endMs = new Date(range.endDate + 'T00:00:00Z').getTime()
          const expectedDays = Math.floor((endMs - startMs) / (24 * 60 * 60 * 1000)) + 1

          expect(dates).toHaveLength(expectedDays)

          // 验证日期连续且覆盖完整
          expect(dates[0].date).toBe(range.startDate)
          expect(dates[dates.length - 1].date).toBe(range.endDate)

          // 验证日期严格递增
          for (let i = 1; i < dates.length; i++) {
            expect(dates[i].date > dates[i - 1].date).toBe(true)
          }
        }
      ),
      { numRuns: 200 }
    )
  })

  /**
   * **Validates: Requirements 3.1**
   * 
   * 对于生成的每个日期条目，display 字段应为 MM-DD 格式，
   * 且与 date 字段的月-日部分一致。
   */
  test('display 字段为 MM-DD 格式，与 date 字段一致', () => {
    fc.assert(
      fc.property(
        dateRangeArb,
        (range) => {
          const dateMap = {}
          const dates = buildDateListWithSchedules(range.startDate, range.endDate, dateMap)

          dates.forEach(entry => {
            // display 应为 MM-DD 格式
            expect(entry.display).toMatch(/^\d{2}-\d{2}$/)

            // display 应与 date 字段的月-日部分一致
            const expectedDisplay = entry.date.slice(5) // 'YYYY-MM-DD' → 'MM-DD'
            expect(entry.display).toBe(expectedDisplay)
          })
        }
      ),
      { numRuns: 200 }
    )
  })

  /**
   * **Validates: Requirements 3.1**
   * 
   * 对于生成的每个日期条目，weekday 字段应为有效的中文星期名称，
   * 且与 date 字段对应的星期一致。
   */
  test('weekday 字段正确对应 date 的星期', () => {
    const weekDays = ['周日', '周一', '周二', '周三', '周四', '周五', '周六']

    fc.assert(
      fc.property(
        dateRangeArb,
        (range) => {
          const dateMap = {}
          const dates = buildDateListWithSchedules(range.startDate, range.endDate, dateMap)

          dates.forEach(entry => {
            // weekday 应为有效值
            expect(weekDays).toContain(entry.weekday)

            // weekday 应与 date 对应的星期一致
            const d = new Date(entry.date + 'T12:00:00Z') // 用中午避免时区问题
            const expectedWeekday = weekDays[d.getUTCDay()]
            expect(entry.weekday).toBe(expectedWeekday)
          })
        }
      ),
      { numRuns: 200 }
    )
  })

  /**
   * **Validates: Requirements 3.1**
   * 
   * 对于无排班数据的日期，status 应为 'none'，timeSlots 应为空数组。
   */
  test('无排班数据的日期 status 为 none，timeSlots 为空', () => {
    fc.assert(
      fc.property(
        dateRangeArb,
        (range) => {
          const dateMap = {} // 空排班
          const dates = buildDateListWithSchedules(range.startDate, range.endDate, dateMap)

          dates.forEach(entry => {
            expect(entry.status).toBe('none')
            expect(entry.timeSlots).toEqual([])
          })
        }
      ),
      { numRuns: 100 }
    )
  })
})
