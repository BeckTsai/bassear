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

/**
 * 同一排列展開所有把位：把指定窗寬的把位窗從第 0 格滑到指板末端，
 * 逐窗解運指、去除重複指法，依把位由低到高列出（單一和弦用）。
 * 全部把位都無解時回報一筆 unsolvable。
 */
export function generateAllPositionsSolved(
  exercise: Omit<Exercise, 'positionWindow'>,
  tuning: Tuning,
  span: number,
): SolveResult {
  const label = chordLabel(exercise.rootPc, exercise.quality)
  const seen = new Set<string>()
  const solved: SolvedSegment[] = []

  for (let lowFret = 0; lowFret <= MAX_FRET - span + 1; lowFret++) {
    const segment = solveSegment(
      { ...exercise, positionWindow: { lowFret, span } },
      tuning,
      exercise.rootPc,
      label,
    )
    if (!segment) continue
    const key = JSON.stringify(segment.positions)
    if (seen.has(key)) continue
    seen.add(key)
    const frets = segment.positions.map((p) => p.fret)
    solved.push({
      ...segment,
      label: `${label} · 第 ${Math.min(...frets)}–${Math.max(...frets)} 格`,
    })
  }

  // 同把位窗可能滑出相同低格但不同高格的解，仍依實際最低格排序
  const ordered = [...solved].sort(
    (a, b) =>
      Math.min(...a.positions.map((p) => p.fret)) -
      Math.min(...b.positions.map((p) => p.fret)),
  )
  return {
    solved: ordered,
    unsolvable: ordered.length === 0 ? [label] : [],
  }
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
