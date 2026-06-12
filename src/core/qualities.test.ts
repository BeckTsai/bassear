import { describe, expect, test } from 'vitest'
import { formatNoteName } from './spelling'
import {
  QUALITIES,
  QUALITY_IDS,
  chordLabel,
  spelledChordTones,
} from './qualities'

describe('QUALITIES（PLAN.md §3.2 的 9 種屬性半音結構）', () => {
  test('共 9 種屬性', () => {
    expect(QUALITY_IDS).toHaveLength(9)
  })

  test.each([
    ['maj7', [0, 4, 7, 11]],
    ['m7', [0, 3, 7, 10]],
    ['m7b5', [0, 3, 6, 10]],
    ['dom7', [0, 4, 7, 10]],
    ['aug7', [0, 4, 8, 10]],
    ['mMaj7', [0, 3, 7, 11]],
    ['m6', [0, 3, 7, 9]],
    ['dim7', [0, 3, 6, 9]],
    ['augMaj7', [0, 4, 8, 11]],
  ] as const)('%s 的音程結構為 %j', (id, intervals) => {
    expect(QUALITIES[id].intervals).toEqual(intervals)
  })

  test('m6 的第四個和弦音是六度，其餘屬性是七度', () => {
    expect(QUALITIES.m6.degrees).toEqual([1, 3, 5, 6])
    expect(QUALITIES.dim7.degrees).toEqual([1, 3, 5, 7])
  })
})

describe('spelledChordTones（拼法整合）', () => {
  function names(rootPc: number, qualityId: keyof typeof QUALITIES): string[] {
    return spelledChordTones(rootPc, qualityId).map((tone) =>
      formatNoteName(tone.name),
    )
  }

  test('Cm7♭5 → C E♭ G♭ B♭', () => {
    expect(names(0, 'm7b5')).toEqual(['C', 'E♭', 'G♭', 'B♭'])
  })

  test('Cdim7 → C E♭ G♭ B𝄫（理論拼法）', () => {
    expect(names(0, 'dim7')).toEqual(['C', 'E♭', 'G♭', 'B𝄫'])
  })

  test('Cm6 → C E♭ G A', () => {
    expect(names(0, 'm6')).toEqual(['C', 'E♭', 'G', 'A'])
  })

  test('F♯Maj7 → F♯ A♯ C♯ E♯', () => {
    expect(names(6, 'maj7')).toEqual(['F♯', 'A♯', 'C♯', 'E♯'])
  })

  test('CAugMaj7 → C E G♯ B', () => {
    expect(names(0, 'augMaj7')).toEqual(['C', 'E', 'G♯', 'B'])
  })

  test('E♭Dom7 → E♭ G B♭ D♭', () => {
    expect(names(3, 'dom7')).toEqual(['E♭', 'G', 'B♭', 'D♭'])
  })

  test('每個音帶 degree 與 pc', () => {
    const tones = spelledChordTones(0, 'm7')
    expect(tones.map((tone) => tone.degree)).toEqual([1, 3, 5, 7])
    expect(tones.map((tone) => tone.pc)).toEqual([0, 3, 7, 10])
  })

  test('chordLabel：根音慣用拼法＋屬性標籤', () => {
    expect(chordLabel(10, 'm7b5')).toBe('B♭m7♭5')
    expect(chordLabel(6, 'maj7')).toBe('F♯Maj7')
    expect(chordLabel(12, 'dim7')).toBe('Cdim7')
  })

  test('9 屬性 × 12 根音全部可拼寫（不丟例外）', () => {
    for (const id of QUALITY_IDS) {
      for (let pc = 0; pc < 12; pc++) {
        expect(() => spelledChordTones(pc, id)).not.toThrow()
      }
    }
  })
})
