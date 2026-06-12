import { describe, expect, test } from 'vitest'
import { BOX_INTERVALS_MS, isDue, reviewItem } from './srs'

const NOW = 1_700_000_000_000
const DAY = 86_400_000

describe('reviewItem（Leitner box）', () => {
  test('新項目答對 → box 1，10 分鐘後到期', () => {
    const item = reviewItem(null, 'M3:m7', true, NOW)
    expect(item).toEqual({
      itemKey: 'M3:m7',
      box: 1,
      nextDue: NOW + BOX_INTERVALS_MS[1],
    })
  })

  test('連續答對逐級升 box，封頂 5', () => {
    let item = reviewItem(null, 'k', true, NOW)
    for (let i = 0; i < 6; i++) item = reviewItem(item, 'k', true, NOW)
    expect(item.box).toBe(5)
    expect(item.nextDue).toBe(NOW + 14 * DAY)
  })

  test('答錯 → 退回 box 1', () => {
    let item = reviewItem(null, 'k', true, NOW)
    item = reviewItem(item, 'k', true, NOW)
    item = reviewItem(item, 'k', false, NOW)
    expect(item.box).toBe(1)
  })

  test('box 間隔遞增：box2=1天、box3=3天、box4=7天', () => {
    expect(BOX_INTERVALS_MS[2]).toBe(DAY)
    expect(BOX_INTERVALS_MS[3]).toBe(3 * DAY)
    expect(BOX_INTERVALS_MS[4]).toBe(7 * DAY)
  })
})

describe('isDue', () => {
  test('沒練過的項目視為到期', () => {
    expect(isDue(undefined, NOW)).toBe(true)
  })

  test('nextDue 已過 → 到期；未到 → 不到期', () => {
    const item = reviewItem(null, 'k', true, NOW)
    expect(isDue(item, NOW + BOX_INTERVALS_MS[1] + 1)).toBe(true)
    expect(isDue(item, NOW + 1)).toBe(false)
  })
})
