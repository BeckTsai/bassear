import { describe, expect, test } from 'vitest'
import { circleOfFifths } from './circleOfFifths'

describe('circleOfFifths', () => {
  test('上行（加四度）自 C：C F B♭ E♭ A♭ D♭ F♯ B E A D G', () => {
    expect(circleOfFifths('asc', 0)).toEqual([
      0, 5, 10, 3, 8, 1, 6, 11, 4, 9, 2, 7,
    ])
  })

  test('下行（加五度）自 C：C G D A E B F♯ D♭ A♭ E♭ B♭ F', () => {
    expect(circleOfFifths('desc', 0)).toEqual([
      0, 7, 2, 9, 4, 11, 6, 1, 8, 3, 10, 5,
    ])
  })

  test('自其他根音起算會旋轉序列：上行自 B♭（10）', () => {
    expect(circleOfFifths('asc', 10).slice(0, 3)).toEqual([10, 3, 8])
  })

  test('涵蓋全部 12 個根音不重複', () => {
    for (const direction of ['asc', 'desc'] as const) {
      const roots = circleOfFifths(direction, 4)
      expect(new Set(roots).size).toBe(12)
    }
  })
})
