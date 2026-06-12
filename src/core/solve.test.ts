import { describe, expect, test } from 'vitest'
import { TUNING_5 } from './fretboard'
import { generateSolvedSegments } from './solve'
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
