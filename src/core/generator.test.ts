import { describe, expect, test } from 'vitest'
import { generateSegments, lowestRootMidi, type Exercise } from './generator'
import { realizePattern } from './patterns'

const baseExercise: Exercise = {
  id: 'test',
  module: 'M1',
  quality: 'm7',
  rootPc: 0,
  patternId: 'adj-asc-R',
  progression: 'single',
  positionWindow: { lowFret: 0, span: 4 },
}

describe('lowestRootMidi（B0 起的最低可用根音）', () => {
  test('C → MIDI 24（C1）', () => {
    expect(lowestRootMidi(0)).toBe(24)
  })

  test('B → MIDI 23（B0，5 弦空弦）', () => {
    expect(lowestRootMidi(11)).toBe(23)
  })

  test('B♭ → MIDI 34（B♭1）', () => {
    expect(lowestRootMidi(10)).toBe(34)
  })
})

describe('generateSegments', () => {
  test('單一和弦 → 1 段，音符與 realizePattern 一致', () => {
    const segments = generateSegments(baseExercise)
    expect(segments).toHaveLength(1)
    expect(segments[0].rootPc).toBe(0)
    expect(segments[0].notes).toEqual(
      realizePattern('adj-asc-R', 'm7', 0, lowestRootMidi(0) + 12),
    )
  })

  test('五度圈上行 → 12 段，根音依序 C F B♭ …', () => {
    const segments = generateSegments({
      ...baseExercise,
      progression: 'cycle-asc',
    })
    expect(segments).toHaveLength(12)
    expect(segments.map((s) => s.rootPc).slice(0, 4)).toEqual([0, 5, 10, 3])
  })

  test('五度圈下行 → 12 段，根音依序 C G D …', () => {
    const segments = generateSegments({
      ...baseExercise,
      progression: 'cycle-desc',
    })
    expect(segments.map((s) => s.rootPc).slice(0, 3)).toEqual([0, 7, 2])
  })

  test('每段都帶該根音的屬性標籤（顯示用）', () => {
    const segments = generateSegments({
      ...baseExercise,
      quality: 'm7b5',
      progression: 'cycle-asc',
    })
    expect(segments[0].label).toBe('Cm7♭5')
    expect(segments[2].label).toBe('B♭m7♭5')
  })

  test('下行排列的框架根音抬高一個八度（避免低於音域）', () => {
    const segments = generateSegments({
      ...baseExercise,
      patternId: 'adj-desc-R',
    })
    // 框架根音 = lowestRootMidi + 12，下行 R753 最低音不低於 B0（23）
    const midis = segments[0].notes.map((n) => n.midi)
    expect(Math.min(...midis)).toBeGreaterThanOrEqual(23)
  })
})
