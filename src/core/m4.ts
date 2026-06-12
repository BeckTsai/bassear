import { padVoicing } from '../audio/voicing'
import { lowestRootMidi } from './generator'
import { mod12 } from './pitch'
import { QUALITIES, QUALITY_IDS, type QualityId } from './qualities'

export interface M4Question {
  quality: QualityId
  rootPc: number
  /** 目標槽位 0–3 */
  slot: number
  /** 顯示用：R / 3 / 5 / 6 / 7 */
  degreeLabel: string
  targetPc: number
  /** 出題和弦（中音域 voicing） */
  chordMidis: number[]
}

/** 出題：rng 依序消耗（屬性、根音、槽位） */
export function buildM4Question(rng: () => number): M4Question {
  const quality =
    QUALITY_IDS[Math.min(Math.floor(rng() * QUALITY_IDS.length), 8)]
  const rootPc = Math.min(Math.floor(rng() * 12), 11)
  const slot = Math.min(Math.floor(rng() * 4), 3)
  const def = QUALITIES[quality]
  const degree = def.degrees[slot]
  return {
    quality,
    rootPc,
    slot,
    degreeLabel: degree === 1 ? 'R' : String(degree),
    targetPc: mod12(rootPc + def.intervals[slot]),
    chordMidis: padVoicing(lowestRootMidi(rootPc) + 12, def.intervals),
  }
}

/** 八度不限：pitch class 相符即正確（PLAN.md M4） */
export function checkM4Answer(playedMidi: number, targetPc: number): boolean {
  return mod12(playedMidi) === targetPc
}
