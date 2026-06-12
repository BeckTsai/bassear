import { lowestRootMidi } from './generator'
import { mod12 } from './pitch'
import { QUALITIES, chordLabel, type QualityId } from './qualities'
import type { Degree } from './spelling'

/** 一小節的羅馬級數定義 */
export interface BluesBar {
  roman: string
  /** 相對主音的半音數 */
  offset: number
  quality: QualityId
}

/**
 * 12 小節 jazz blues 羅馬級數模板（PLAN.md §3.2：書中 B♭ blues 的
 * ♯IVdim7、VI7 等變化轉成級數，移調 12 調；不重製書中原譜）。
 */
export const BLUES_TEMPLATE: readonly BluesBar[] = [
  { roman: 'I7', offset: 0, quality: 'dom7' },
  { roman: 'IV7', offset: 5, quality: 'dom7' },
  { roman: 'I7', offset: 0, quality: 'dom7' },
  { roman: 'I7', offset: 0, quality: 'dom7' },
  { roman: 'IV7', offset: 5, quality: 'dom7' },
  { roman: '♯IV°7', offset: 6, quality: 'dim7' },
  { roman: 'I7', offset: 0, quality: 'dom7' },
  { roman: 'VI7', offset: 9, quality: 'dom7' },
  { roman: 'ii7', offset: 2, quality: 'm7' },
  { roman: 'V7', offset: 7, quality: 'dom7' },
  { roman: 'I7', offset: 0, quality: 'dom7' },
  { roman: 'V7', offset: 7, quality: 'dom7' },
]

export interface BluesChord {
  roman: string
  rootPc: number
  quality: QualityId
  label: string
}

export function bluesProgression(keyPc: number): BluesChord[] {
  return BLUES_TEMPLATE.map((bar) => {
    const rootPc = mod12(keyPc + bar.offset)
    return {
      roman: bar.roman,
      rootPc,
      quality: bar.quality,
      label: chordLabel(rootPc, bar.quality),
    }
  })
}

export interface BluesLineNote {
  midi: number
  degree: Degree
}

export interface BluesLineBar extends BluesChord {
  notes: BluesLineNote[]
}

function shuffle<T>(items: T[], rng: () => number): T[] {
  const result = [...items]
  for (let i = result.length - 1; i > 0; i--) {
    const j = Math.min(Math.floor(rng() * (i + 1)), i)
    ;[result[i], result[j]] = [result[j], result[i]]
  }
  return result
}

/**
 * 規則生成 walking 雛形：每小節 4 個四分音符 chord tone，
 * 第一拍固定根音、其餘槽位隨機排序（rng 注入可重現）。
 */
export function generateBluesLine(
  keyPc: number,
  rng: () => number,
): BluesLineBar[] {
  return bluesProgression(keyPc).map((chord) => {
    const quality = QUALITIES[chord.quality]
    const frameRoot = lowestRootMidi(chord.rootPc) + 12
    const slots = [0, ...shuffle([1, 2, 3], rng)]
    return {
      ...chord,
      notes: slots.map((slot) => ({
        midi: frameRoot + quality.intervals[slot],
        degree: quality.degrees[slot],
      })),
    }
  })
}
