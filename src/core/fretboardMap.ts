import { MAX_FRET, type Tuning } from './fretboard'
import { mod12 } from './pitch'
import { spelledChordTones, type QualityId } from './qualities'
import type { Degree, NoteName } from './spelling'

/** 指板上的一個 chord tone 位置 */
export interface ChordTonePosition {
  string: number
  fret: number
  degree: Degree
  pc: number
  name: NoteName
}

/**
 * 全指板 chord tone 映射：列出該和弦所有 chord tone
 * 在每條弦 0–24 格的位置（M1 全指板視圖／M6 即時指板用）。
 */
export function chordTonePositions(
  rootPc: number,
  qualityId: QualityId,
  tuning: Tuning,
  maxFret: number = MAX_FRET,
): ChordTonePosition[] {
  const tones = spelledChordTones(rootPc, qualityId)
  const byPc = new Map(tones.map((tone) => [tone.pc, tone]))

  return tuning.openMidis.flatMap((open, string) =>
    Array.from({ length: maxFret + 1 }, (_, fret) => fret).flatMap((fret) => {
      const tone = byPc.get(mod12(open + fret))
      if (!tone) return []
      return [{ string, fret, degree: tone.degree, pc: tone.pc, name: tone.name }]
    }),
  )
}
