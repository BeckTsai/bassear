import { describe, expect, test } from 'vitest'
import { chordTonePositions } from './fretboardMap'
import { TUNING_4, TUNING_5 } from './fretboard'

describe('chordTonePositions（全指板 chord tone 映射，0–24 格）', () => {
  test('Cmaj7 在 5 弦：已知位置抽查', () => {
    const positions = chordTonePositions(0, 'maj7', TUNING_5)
    const find = (string: number, fret: number) =>
      positions.find((p) => p.string === string && p.fret === fret)

    // B 弦第 1 格 = C（根音）
    expect(find(0, 1)?.degree).toBe(1)
    // B 弦第 5 格 = E（3rd）
    expect(find(0, 5)?.degree).toBe(3)
    // G 弦空弦 = G（5th）
    expect(find(4, 0)?.degree).toBe(5)
    // E 弦第 7 格 = B（7th）
    expect(find(1, 7)?.degree).toBe(7)
    // 非和弦音不出現：B 弦第 2 格 = C♯
    expect(find(0, 2)).toBeUndefined()
  })

  test('涵蓋整個 24 格指板（含第 24 格）', () => {
    const positions = chordTonePositions(0, 'maj7', TUNING_5)
    const maxFret = Math.max(...positions.map((p) => p.fret))
    expect(maxFret).toBe(24)
    // G 弦第 24 格 = G6（pc 7，5th）
    expect(
      positions.find((p) => p.string === 4 && p.fret === 24)?.degree,
    ).toBe(5)
  })

  test('每條弦的每個位置 pc 正確且不重複', () => {
    const positions = chordTonePositions(3, 'm7b5', TUNING_5)
    const seen = new Set<string>()
    for (const p of positions) {
      const key = `${p.string}:${p.fret}`
      expect(seen.has(key)).toBe(false)
      seen.add(key)
      expect((TUNING_5.openMidis[p.string] + p.fret) % 12).toBe(p.pc)
    }
    // 4 個 chord tone pc × 每弦 25 格 ≈ 每弦 8–9 個位置
    expect(positions.length).toBeGreaterThan(35)
  })

  test('m6 的第四音 degree 為 6', () => {
    const positions = chordTonePositions(0, 'm6', TUNING_5)
    // A（pc 9）在 G 弦第 2 格
    expect(
      positions.find((p) => p.string === 4 && p.fret === 2)?.degree,
    ).toBe(6)
  })

  test('4 弦模式只有 4 條弦', () => {
    const positions = chordTonePositions(0, 'maj7', TUNING_4)
    expect(Math.max(...positions.map((p) => p.string))).toBe(3)
  })
})
