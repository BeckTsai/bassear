import { circleOfFifths } from './circleOfFifths'
import { mod12 } from './pitch'
import { QUALITIES, type QualityId } from './qualities'
import { realizePattern, type PatternNote } from './patterns'
import { ROOT_SPELLINGS, formatNoteName } from './spelling'

/** 把位窗：起始格＋涵蓋格數（PLAN.md §3.2，預設 4 格範圍） */
export interface PositionWindow {
  lowFret: number
  span: number
}

/** 行進方式：單一和弦／五度圈上行／五度圈下行 */
export type Progression = 'single' | 'cycle-asc' | 'cycle-desc'

/** 練習定義（PLAN.md §6 資料模型） */
export interface Exercise {
  id: string
  module: 'M1'
  quality: QualityId
  rootPc: number
  patternId: string
  progression: Progression
  positionWindow: PositionWindow
  keyContext?: string
}

/** 一段＝一個根音的排列實現 */
export interface ExerciseSegment {
  rootPc: number
  /** 顯示用和弦名，如 "B♭m7♭5" */
  label: string
  notes: PatternNote[]
}

/** 該 pitch class 在 5 弦音域（B0 起）的最低根音 MIDI */
export function lowestRootMidi(pc: number): number {
  return 23 + mod12(pc - 11)
}

/**
 * 展開練習為音符段落。框架根音取最低可用根音再抬高一個八度，
 * 讓下行排列與低半音趨近音都不低於 B0。
 */
export function generateSegments(exercise: Exercise): ExerciseSegment[] {
  const roots =
    exercise.progression === 'single'
      ? [exercise.rootPc]
      : circleOfFifths(
          exercise.progression === 'cycle-asc' ? 'asc' : 'desc',
          exercise.rootPc,
        )
  return roots.map((rootPc) => ({
    rootPc,
    label: `${formatNoteName(ROOT_SPELLINGS[mod12(rootPc)])}${QUALITIES[exercise.quality].label}`,
    notes: realizePattern(
      exercise.patternId,
      exercise.quality,
      rootPc,
      lowestRootMidi(rootPc) + 12,
    ),
  }))
}
