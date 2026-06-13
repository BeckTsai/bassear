import { describe, expect, test } from 'vitest'
import { buildQuestion, pickWeighted } from './questionGen'
import type { HeatmapGrid } from '../../storage/heatmap'

describe('pickWeighted（權重抽選，roll ∈ [0,1)）', () => {
  const items = [
    { value: 'a', weight: 1 },
    { value: 'b', weight: 3 },
  ]

  test('roll 落在累積區間內取對應項（a 佔前 1/4）', () => {
    expect(pickWeighted(items, 0)).toBe('a')
    expect(pickWeighted(items, 0.24)).toBe('a')
    expect(pickWeighted(items, 0.25)).toBe('b')
    expect(pickWeighted(items, 0.99)).toBe('b')
  })

  test('權重全為 0 時退化為均勻（不丟例外）', () => {
    const zero = [
      { value: 'x', weight: 0 },
      { value: 'y', weight: 0 },
    ]
    expect(['x', 'y']).toContain(pickWeighted(zero, 0.6))
  })
})

describe('buildQuestion（M1 彈過的屬性優先出題）', () => {
  test('空進度 → 依 rng 均勻出題，附中音域和弦 voicing', () => {
    // rng 依序回傳：屬性 roll、根音 roll
    const rolls = [0, 0.5]
    const rng = () => rolls.shift() ?? 0
    const question = buildQuestion({}, rng)
    expect(question.quality).toBe('maj7') // roll 0 → 第一個屬性
    expect(question.rootPc).toBe(6) // 0.5 × 12
    expect(question.midis).toHaveLength(4)
    // voicing 根音在中音域 C3–B3（48–59）
    expect(question.midis[0]).toBeGreaterThanOrEqual(48)
    expect(question.midis[0]).toBeLessThanOrEqual(59)
  })

  test('SRS 到期的屬性加權 +10：dim7 到期時 roll 中段抽到 dim7', () => {
    // 權重：dim7 = 11、其餘 8 個各 1，總 19；dim7 區間約 [8/19, 19/19)
    const rng = () => 0.7
    const question = buildQuestion({}, rng, new Set(['dim7']))
    expect(question.quality).toBe('dim7')
  })

  test('M1 練過的屬性權重高：m7 練 20 次後 roll 中段抽到 m7', () => {
    const grid: HeatmapGrid = {
      m7: Array.from({ length: 12 }, () => 0).map((_, i) =>
        i === 0 ? 20 : 0,
      ),
    }
    // 權重：m7 = 1+20 = 21，其餘 8 個各 1，總 29；m7 區間約 [1/29, 22/29)
    const rng = () => 0.5
    const question = buildQuestion(grid, rng)
    expect(question.quality).toBe('m7')
  })
})
