import { describe, expect, test } from 'vitest'
import { aggregateHeatmap, heatLevel } from './heatmap'

describe('aggregateHeatmap（12 調 × 9 屬性練習次數）', () => {
  test('空紀錄 → 全 0', () => {
    const grid = aggregateHeatmap([])
    expect(grid.maj7?.[0] ?? 0).toBe(0)
  })

  test('累計同組合次數', () => {
    const grid = aggregateHeatmap([
      { quality: 'm7', rootPc: 0 },
      { quality: 'm7', rootPc: 0 },
      { quality: 'm7', rootPc: 5 },
      { quality: 'dim7', rootPc: 0 },
    ])
    expect(grid.m7[0]).toBe(2)
    expect(grid.m7[5]).toBe(1)
    expect(grid.dim7[0]).toBe(1)
    expect(grid.maj7?.[0] ?? 0).toBe(0)
  })

  test('rootPc 正規化到 0–11', () => {
    const grid = aggregateHeatmap([{ quality: 'maj7', rootPc: 12 }])
    expect(grid.maj7[0]).toBe(1)
  })
})

describe('heatLevel（次數 → 0–4 級顯示強度）', () => {
  test.each([
    [0, 0],
    [1, 1],
    [2, 2],
    [4, 3],
    [8, 4],
    [100, 4],
  ])('%i 次 → 級別 %i', (count, level) => {
    expect(heatLevel(count)).toBe(level)
  })
})
