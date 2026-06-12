import { padVoicing } from '../audio/voicing'
import { lowestRootMidi } from './generator'
import { mod12 } from './pitch'

export type KeyMode = 'major' | 'minor'
/** 難度階梯：1 = 1-3-5、2 = 全自然音級、3 = 半音級數 */
export type M2Tier = 1 | 2 | 3

export interface DegreeDef {
  label: string
  /** 相對主音的半音數 */
  semitone: number
}

const MAJOR_NATURAL: DegreeDef[] = [
  { label: '1', semitone: 0 },
  { label: '2', semitone: 2 },
  { label: '3', semitone: 4 },
  { label: '4', semitone: 5 },
  { label: '5', semitone: 7 },
  { label: '6', semitone: 9 },
  { label: '7', semitone: 11 },
]

const MINOR_NATURAL: DegreeDef[] = [
  { label: '1', semitone: 0 },
  { label: '2', semitone: 2 },
  { label: '♭3', semitone: 3 },
  { label: '4', semitone: 5 },
  { label: '5', semitone: 7 },
  { label: '♭6', semitone: 8 },
  { label: '♭7', semitone: 10 },
]

const CHROMATIC: DegreeDef[] = [
  { label: '1', semitone: 0 },
  { label: '♭2', semitone: 1 },
  { label: '2', semitone: 2 },
  { label: '♭3', semitone: 3 },
  { label: '3', semitone: 4 },
  { label: '4', semitone: 5 },
  { label: '♯4', semitone: 6 },
  { label: '5', semitone: 7 },
  { label: '♭6', semitone: 8 },
  { label: '6', semitone: 9 },
  { label: '♭7', semitone: 10 },
  { label: '7', semitone: 11 },
]

export function degreesForTier(tier: M2Tier, mode: KeyMode): DegreeDef[] {
  const natural = mode === 'major' ? MAJOR_NATURAL : MINOR_NATURAL
  if (tier === 1) return [natural[0], natural[2], natural[4]]
  if (tier === 2) return natural
  return CHROMATIC
}

const MAJOR_TRIAD = [0, 4, 7] as const
const MINOR_TRIAD = [0, 3, 7] as const

/** I–IV–V–I 終止式（中音域三和弦；小調 V 級用和聲小調的大三和弦） */
export function cadenceChords(keyPc: number, mode: KeyMode): number[][] {
  const tonicTriad = mode === 'major' ? MAJOR_TRIAD : MINOR_TRIAD
  const subdominantTriad = tonicTriad
  const chord = (rootPc: number, triad: readonly number[]) =>
    padVoicing(lowestRootMidi(mod12(rootPc)) + 12, triad)
  const tonic = chord(keyPc, tonicTriad)
  return [
    tonic,
    chord(keyPc + 5, subdominantTriad),
    chord(keyPc + 7, MAJOR_TRIAD),
    tonic,
  ]
}

export interface M2Question {
  degree: DegreeDef
  midi: number
}

/** 出題：rng 依序消耗（級數、八度）；音域限制在 bass 區 C2–B3 */
export function buildM2Question(
  keyPc: number,
  mode: KeyMode,
  tier: M2Tier,
  rng: () => number,
): M2Question {
  const degrees = degreesForTier(tier, mode)
  const degree = degrees[Math.min(Math.floor(rng() * degrees.length), degrees.length - 1)]
  const pc = mod12(keyPc + degree.semitone)
  // C2（36）–B3（59）內每個 pc 有兩個八度候選
  const low = 36 + pc
  const midi = rng() < 0.5 ? low : low + 12
  return { degree, midi }
}

/** 自適應難度（PLAN.md 共用系統）：滿 10 題後 >90% 升級、<60% 降級 */
export function adaptTier(tier: M2Tier, correct: number, total: number): M2Tier {
  if (total < 10) return tier
  const rate = correct / total
  if (rate > 0.9) return Math.min(tier + 1, 3) as M2Tier
  if (rate < 0.6) return Math.max(tier - 1, 1) as M2Tier
  return tier
}
