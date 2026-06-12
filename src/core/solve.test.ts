import { describe, expect, test } from 'vitest'
import { TUNING_5 } from './fretboard'
import {
  FULL_FRETBOARD,
  generateAllPatternsSolved,
  generateAllPositionsSolved,
  generateSolvedSegments,
} from './solve'
import type { Exercise } from './generator'

const cycleExercise: Exercise = {
  id: 'solve-test',
  module: 'M1',
  quality: 'm7',
  rootPc: 0,
  patternId: 'adj-asc-R',
  progression: 'cycle-asc',
  positionWindow: { lowFret: 0, span: 5 },
}

describe('generateSolvedSegments（八度搜尋：低把位涵蓋全 12 根音）', () => {
  test('五度圈上行 m7 在 0–4 格把位窗內 12 段全部可解（5 弦）', () => {
    const { solved, unsolvable } = generateSolvedSegments(
      cycleExercise,
      TUNING_5,
    )
    expect(unsolvable).toEqual([])
    expect(solved).toHaveLength(12)
  })

  test('每段位置都在窗內（空弦例外）且音高正確', () => {
    const { solved } = generateSolvedSegments(cycleExercise, TUNING_5)
    for (const segment of solved) {
      for (const [i, pos] of segment.positions.entries()) {
        expect(TUNING_5.openMidis[pos.string] + pos.fret).toBe(
          segment.notes[i].midi,
        )
        if (pos.fret !== 0) {
          expect(pos.fret).toBeGreaterThanOrEqual(0)
          expect(pos.fret).toBeLessThanOrEqual(4)
        }
      }
    }
  })

  test('高把位窗（12–16 格，5 格伸展）也全部可解', () => {
    const { solved, unsolvable } = generateSolvedSegments(
      {
        ...cycleExercise,
        positionWindow: { lowFret: 12, span: 5 },
      },
      TUNING_5,
    )
    expect(unsolvable).toEqual([])
    expect(solved).toHaveLength(12)
  })

  test('段落帶選定的 rootMidi（和弦 pad 用）且與第一個音同根', () => {
    const { solved } = generateSolvedSegments(cycleExercise, TUNING_5)
    for (const segment of solved) {
      expect(segment.rootMidi % 12).toBe((segment.rootPc + 12) % 12)
    }
  })

  test('交替排列開啟往返句 → 7 音回文（含後半句反向）', () => {
    const { solved } = generateSolvedSegments(
      {
        ...cycleExercise,
        patternId: 'alt-R537',
        progression: 'single',
        retrograde: true,
      },
      TUNING_5,
    )
    const midis = solved[0].notes.map((n) => n.midi)
    expect(midis).toHaveLength(7)
    expect(midis).toEqual([...midis].reverse())
    expect(solved[0].positions).toHaveLength(7)
  })

  test('往返句只套用在交替排列（相鄰排列不受影響）', () => {
    const { solved } = generateSolvedSegments(
      {
        ...cycleExercise,
        progression: 'single',
        retrograde: true,
      },
      TUNING_5,
    )
    expect(solved[0].notes).toHaveLength(4)
  })

  test('真的無解的組合列入 unsolvable（雙八度塞進 4 格窗）', () => {
    const { solved, unsolvable } = generateSolvedSegments(
      {
        ...cycleExercise,
        patternId: 'two-octave',
        progression: 'single',
        positionWindow: { lowFret: 3, span: 4 },
      },
      TUNING_5,
    )
    expect(solved).toHaveLength(0)
    expect(unsolvable).toHaveLength(1)
  })
})

describe('generateAllPatternsSolved（單一和弦 × 全部 22 條排列）', () => {
  const base = {
    id: 'all-test',
    module: 'M1' as const,
    quality: 'maj7' as const,
    rootPc: 0,
    progression: 'single' as const,
    positionWindow: FULL_FRETBOARD,
  }

  test('全指板窗下 22 條排列全部可解，標籤含和弦名與排列名', () => {
    const { solved, unsolvable } = generateAllPatternsSolved(base, TUNING_5)
    expect(unsolvable).toEqual([])
    expect(solved).toHaveLength(22)
    expect(solved[0].label).toBe('CMaj7 · R357')
    expect(solved.map((s) => s.label)).toContain('CMaj7 · 雙八度跑句')
    expect(solved.map((s) => s.label)).toContain(
      'CMaj7 · 轉位上行（R→3→5→7）',
    )
  })

  test('retrograde 只影響交替排列（7 音），相鄰仍 4 音', () => {
    const { solved } = generateAllPatternsSolved(
      { ...base, retrograde: true },
      TUNING_5,
    )
    const adjacent = solved.find((s) => s.label.endsWith('R357'))
    const alternating = solved.find((s) => s.label.endsWith('R537'))
    expect(adjacent?.notes).toHaveLength(4)
    expect(alternating?.notes).toHaveLength(7)
  })

  test('窄把位窗時，塞不下的排列列入 unsolvable（如雙八度）', () => {
    const { unsolvable } = generateAllPatternsSolved(
      { ...base, positionWindow: { lowFret: 3, span: 4 } },
      TUNING_5,
    )
    expect(unsolvable.some((label) => label.includes('雙八度'))).toBe(true)
  })
})

describe('generateAllPositionsSolved（同一排列展開所有把位）', () => {
  const base = {
    id: 'pos-test',
    module: 'M1' as const,
    quality: 'maj7' as const,
    rootPc: 0,
    patternId: 'adj-asc-R',
    progression: 'single' as const,
  }

  test('CMaj7 R357 沿指板找出多個相異把位的彈法', () => {
    const { solved, unsolvable } = generateAllPositionsSolved(base, TUNING_5, 5)
    expect(unsolvable).toEqual([])
    expect(solved.length).toBeGreaterThanOrEqual(4)
  })

  test('每段音高正確且指法不重複', () => {
    const { solved } = generateAllPositionsSolved(base, TUNING_5, 5)
    const seen = new Set<string>()
    for (const segment of solved) {
      const key = JSON.stringify(segment.positions)
      expect(seen.has(key)).toBe(false)
      seen.add(key)
      for (const [i, pos] of segment.positions.entries()) {
        expect(TUNING_5.openMidis[pos.string] + pos.fret).toBe(
          segment.notes[i].midi,
        )
      }
    }
  })

  test('標籤標明實際格數範圍，並依把位由低到高排序', () => {
    const { solved } = generateAllPositionsSolved(base, TUNING_5, 5)
    for (const segment of solved) {
      expect(segment.label).toMatch(/第 \d+–\d+ 格/)
    }
    const lows = solved.map((s) =>
      Math.min(...s.positions.map((p) => p.fret)),
    )
    expect(lows).toEqual([...lows].sort((a, b) => a - b))
  })

  test('完全無解時回報一筆 unsolvable（雙八度跨 24 半音塞不進任何 4 格窗）', () => {
    const { solved, unsolvable } = generateAllPositionsSolved(
      { ...base, patternId: 'two-octave' },
      TUNING_5,
      4,
    )
    expect(solved).toHaveLength(0)
    expect(unsolvable).toHaveLength(1)
  })
})
