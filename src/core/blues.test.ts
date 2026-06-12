import { describe, expect, test } from 'vitest'
import { BLUES_TEMPLATE, bluesProgression, generateBluesLine } from './blues'
import { QUALITIES } from './qualities'

describe('BLUES_TEMPLATE（羅馬級數模板，12 小節 jazz blues）', () => {
  test('12 小節、起於 I7 終段含 V7 turnaround', () => {
    expect(BLUES_TEMPLATE).toHaveLength(12)
    expect(BLUES_TEMPLATE[0]).toMatchObject({ offset: 0, quality: 'dom7' })
    expect(BLUES_TEMPLATE[11].quality).toBe('dom7')
  })

  test('含 ♯IVdim7 與 VI7 變化（書中 B♭ blues 的特徵和聲）', () => {
    expect(
      BLUES_TEMPLATE.some((bar) => bar.offset === 6 && bar.quality === 'dim7'),
    ).toBe(true)
    expect(
      BLUES_TEMPLATE.some((bar) => bar.offset === 9 && bar.quality === 'dom7'),
    ).toBe(true)
  })
})

describe('bluesProgression（移調到 12 調）', () => {
  test('B♭ 調：第 6 小節為 Edim7、第 9 小節為 Cm7', () => {
    const bars = bluesProgression(10)
    expect(bars).toHaveLength(12)
    expect(bars[0].label).toBe('B♭Dom7')
    expect(bars[5].rootPc).toBe(4) // E
    expect(bars[5].quality).toBe('dim7')
    expect(bars[8].rootPc).toBe(0) // C
    expect(bars[8].quality).toBe('m7')
  })
})

describe('generateBluesLine（規則生成 bass line，不重製書譜）', () => {
  const rng = () => 0.5

  test('每小節 4 個四分音符、第一拍是根音', () => {
    const line = generateBluesLine(10, rng)
    expect(line).toHaveLength(12)
    for (const bar of line) {
      expect(bar.notes).toHaveLength(4)
      expect(bar.notes[0].midi % 12).toBe(bar.rootPc)
      expect(bar.notes[0].degree).toBe(1)
    }
  })

  test('所有音都是該小節和弦的 chord tone', () => {
    const line = generateBluesLine(0, rng)
    for (const bar of line) {
      const pcs = QUALITIES[bar.quality].intervals.map(
        (interval) => (bar.rootPc + interval) % 12,
      )
      for (const note of bar.notes) {
        expect(pcs).toContain(note.midi % 12)
      }
    }
  })

  test('rng 注入可重現', () => {
    const a = generateBluesLine(10, () => 0.3)
    const b = generateBluesLine(10, () => 0.3)
    expect(a).toEqual(b)
  })
})
