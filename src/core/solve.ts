import { MAX_FRET, solveFingering, type FretPosition, type Tuning } from './fretboard'
import { circleOfFifths } from './circleOfFifths'
import {
  lowestRootMidi,
  type Exercise,
  type ExerciseSegment,
  type PositionWindow,
} from './generator'
import { chordLabel } from './qualities'
import { PATTERNS, appendRetrograde, getPattern, realizePattern } from './patterns'

/** 全指板把位窗：0–24 格 */
export const FULL_FRETBOARD: PositionWindow = { lowFret: 0, span: MAX_FRET + 1 }

export interface SolvedSegment extends ExerciseSegment {
  /** 選定的框架根音 MIDI（和弦 pad 取音用） */
  rootMidi: number
  positions: FretPosition[]
}

export interface SolveResult {
  solved: SolvedSegment[]
  /** 在把位窗內無法運指的段落標籤 */
  unsolvable: string[]
}

/** 根音八度候選：低音域起往上找（低 B 弦讓五度圈練習留在低把位） */
const OCTAVE_OFFSETS = [0, 12, 24] as const

/**
 * 展開練習並解運指。每段在三個八度候選中取第一個
 * 全部音符都落在把位窗內的實現（PLAN.md §3.2 指板映射）。
 */
export function generateSolvedSegments(
  exercise: Exercise,
  tuning: Tuning,
): SolveResult {
  const roots =
    exercise.progression === 'single'
      ? [exercise.rootPc]
      : circleOfFifths(
          exercise.progression === 'cycle-asc' ? 'asc' : 'desc',
          exercise.rootPc,
        )

  const solved: SolvedSegment[] = []
  const unsolvable: string[] = []

  for (const rootPc of roots) {
    const label = chordLabel(rootPc, exercise.quality)
    const segment = solveSegment(exercise, tuning, rootPc, label)
    if (segment) solved.push(segment)
    else unsolvable.push(label)
  }
  return { solved, unsolvable }
}

/**
 * 單一和弦 × 全部 20 條排列。每條排列一段，
 * 標籤為「和弦名 · 排列名」；解不出的列入 unsolvable。
 */
export function generateAllPatternsSolved(
  exercise: Omit<Exercise, 'patternId'>,
  tuning: Tuning,
): SolveResult {
  const solved: SolvedSegment[] = []
  const unsolvable: string[] = []
  const prefix = chordLabel(exercise.rootPc, exercise.quality)

  for (const pattern of PATTERNS) {
    const label = `${prefix} · ${pattern.label}`
    const segment = solveSegment(
      { ...exercise, patternId: pattern.id },
      tuning,
      exercise.rootPc,
      label,
    )
    if (segment) solved.push(segment)
    else unsolvable.push(label)
  }
  return { solved, unsolvable }
}

function solveSegment(
  exercise: Exercise,
  tuning: Tuning,
  rootPc: number,
  label: string,
): SolvedSegment | null {
  const applyRetrograde =
    (exercise.retrograde ?? false) &&
    getPattern(exercise.patternId).kind === 'alternating'
  for (const offset of OCTAVE_OFFSETS) {
    const rootMidi = lowestRootMidi(rootPc) + offset
    const realized = realizePattern(
      exercise.patternId,
      exercise.quality,
      rootPc,
      rootMidi,
    )
    const notes = applyRetrograde ? appendRetrograde(realized) : realized
    const positions = solveFingering(
      notes.map((note) => note.midi),
      tuning,
      exercise.positionWindow,
    )
    if (positions) return { rootPc, label, notes, rootMidi, positions }
  }
  return null
}
