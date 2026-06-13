import { describe, expect, test } from 'vitest'
import {
  TUNING_4,
  TUNING_5,
  openStringAlternative,
  solveFingering,
} from './fretboard'

describe('調弦定義', () => {
  test('5 弦 BEADG：B1 E2 A2 D3 G3', () => {
    expect(TUNING_5.openMidis).toEqual([35, 40, 45, 50, 55])
  })

  test('4 弦 EADG：E2 A2 D3 G3', () => {
    expect(TUNING_4.openMidis).toEqual([40, 45, 50, 55])
  })
})

describe('openStringAlternative（空弦音的同音替代位置）', () => {
  test('G 弦空弦 → D 弦第 5 格（同為 G3）', () => {
    expect(openStringAlternative({ string: 4, fret: 0 }, TUNING_5)).toEqual({
      string: 3,
      fret: 5,
    })
  })

  test('E 弦空弦 → B 弦第 5 格', () => {
    expect(openStringAlternative({ string: 1, fret: 0 }, TUNING_5)).toEqual({
      string: 0,
      fret: 5,
    })
  })

  test('最低弦空弦沒有替代位置 → null', () => {
    expect(openStringAlternative({ string: 0, fret: 0 }, TUNING_5)).toBeNull()
    expect(openStringAlternative({ string: 0, fret: 0 }, TUNING_4)).toBeNull()
  })

  test('按弦音（非空弦）不產生替代 → null', () => {
    expect(openStringAlternative({ string: 4, fret: 3 }, TUNING_5)).toBeNull()
  })
})

describe('solveFingering（把位窗內解運指）', () => {
  test('B1 → 5 弦空弦（string 0, fret 0）', () => {
    const result = solveFingering([35], TUNING_5, { lowFret: 0, span: 4 })
    expect(result).toEqual([{ string: 0, fret: 0 }])
  })

  test('Cmaj7 R357（C2 E2 G2 B2）在 1–4 格把位窗內可解', () => {
    const result = solveFingering([36, 40, 43, 47], TUNING_5, {
      lowFret: 1,
      span: 4,
    })
    expect(result).not.toBeNull()
    for (const [i, pos] of result!.entries()) {
      // 每個位置音高正確
      expect(TUNING_5.openMidis[pos.string] + pos.fret).toBe(
        [36, 40, 43, 47][i],
      )
      // 按弦音在窗內；空弦（fret 0）例外允許
      if (pos.fret !== 0) {
        expect(pos.fret).toBeGreaterThanOrEqual(1)
        expect(pos.fret).toBeLessThanOrEqual(4)
      }
    }
  })

  test('同一組音在不同把位窗解出不同位置（同一練習換把位）', () => {
    const low = solveFingering([48, 52, 55, 59], TUNING_5, {
      lowFret: 1,
      span: 4,
    })
    const high = solveFingering([48, 52, 55, 59], TUNING_5, {
      lowFret: 12,
      span: 4,
    })
    expect(low).not.toBeNull()
    expect(high).not.toBeNull()
    expect(high).not.toEqual(low)
    // 高把位：C3 = B 弦 13 格
    expect(high![0]).toEqual({ string: 0, fret: 13 })
  })

  test('窗內無解時回傳 null（C2 只在 B 弦 1 格，5–8 格窗解不出）', () => {
    expect(solveFingering([36], TUNING_5, { lowFret: 5, span: 4 })).toBeNull()
  })

  test('4 弦模式彈不到 B0 → null', () => {
    expect(solveFingering([23], TUNING_4, { lowFret: 0, span: 4 })).toBeNull()
  })

  test('雙八度跑句（C2→C4）需要大窗，0–17 格可解', () => {
    const midis = [36, 40, 43, 47, 48, 52, 55, 59, 60]
    const result = solveFingering(midis, TUNING_5, { lowFret: 0, span: 18 })
    expect(result).not.toBeNull()
  })

  test('偏好移動最小的解：相鄰音落在相近把位', () => {
    const result = solveFingering([45, 50, 55], TUNING_5, {
      lowFret: 0,
      span: 5,
    })
    expect(result).not.toBeNull()
    // A2 D3 G3 最省力的解是三條空弦
    expect(result).toEqual([
      { string: 2, fret: 0 },
      { string: 3, fret: 0 },
      { string: 4, fret: 0 },
    ])
  })

  test('超出指板（24 格以上）→ null', () => {
    expect(
      solveFingering([80], TUNING_5, { lowFret: 0, span: 25 }),
    ).toBeNull()
  })
})
