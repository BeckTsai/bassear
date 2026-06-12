import { mod12 } from './pitch'
import {
  ROOT_SPELLINGS,
  formatNoteName,
  noteNamePc,
  spellChordTone,
  type Degree,
  type NoteName,
} from './spelling'

export type QualityId =
  | 'maj7'
  | 'm7'
  | 'm7b5'
  | 'dom7'
  | 'aug7'
  | 'mMaj7'
  | 'm6'
  | 'dim7'
  | 'augMaj7'

export interface ChordQuality {
  id: QualityId
  /** 顯示名稱 */
  label: string
  /** 由根音起算的半音數（PLAN.md §3.2） */
  intervals: readonly [number, number, number, number]
  /** 各和弦音的度數（決定拼法字母） */
  degrees: readonly [Degree, Degree, Degree, Degree]
}

export const QUALITIES: Record<QualityId, ChordQuality> = {
  maj7: { id: 'maj7', label: 'Maj7', intervals: [0, 4, 7, 11], degrees: [1, 3, 5, 7] },
  m7: { id: 'm7', label: 'm7', intervals: [0, 3, 7, 10], degrees: [1, 3, 5, 7] },
  m7b5: { id: 'm7b5', label: 'm7♭5', intervals: [0, 3, 6, 10], degrees: [1, 3, 5, 7] },
  dom7: { id: 'dom7', label: 'Dom7', intervals: [0, 4, 7, 10], degrees: [1, 3, 5, 7] },
  aug7: { id: 'aug7', label: 'Aug7', intervals: [0, 4, 8, 10], degrees: [1, 3, 5, 7] },
  mMaj7: { id: 'mMaj7', label: 'm(Maj7)', intervals: [0, 3, 7, 11], degrees: [1, 3, 5, 7] },
  m6: { id: 'm6', label: 'm6', intervals: [0, 3, 7, 9], degrees: [1, 3, 5, 6] },
  dim7: { id: 'dim7', label: 'dim7', intervals: [0, 3, 6, 9], degrees: [1, 3, 5, 7] },
  augMaj7: { id: 'augMaj7', label: 'AugMaj7', intervals: [0, 4, 8, 11], degrees: [1, 3, 5, 7] },
}

/** 依書中出現順序排列 */
export const QUALITY_IDS: readonly QualityId[] = [
  'maj7',
  'm7',
  'm7b5',
  'dom7',
  'aug7',
  'mMaj7',
  'm6',
  'dim7',
  'augMaj7',
]

/** 顯示用和弦名：根音慣用拼法＋屬性標籤，如 "B♭m7♭5" */
export function chordLabel(rootPc: number, qualityId: QualityId): string {
  return `${formatNoteName(ROOT_SPELLINGS[mod12(rootPc)])}${QUALITIES[qualityId].label}`
}

export interface SpelledChordTone {
  degree: Degree
  pc: number
  name: NoteName
}

/** 由根音 pc（採書中慣用拼法）展開該屬性的四個已拼法和弦音 */
export function spelledChordTones(
  rootPc: number,
  qualityId: QualityId,
): SpelledChordTone[] {
  return spelledChordTonesFrom(ROOT_SPELLINGS[mod12(rootPc)], qualityId)
}

/** 由指定根音拼法展開和弦音（供自訂拼法情境使用） */
export function spelledChordTonesFrom(
  rootName: NoteName,
  qualityId: QualityId,
): SpelledChordTone[] {
  const quality = QUALITIES[qualityId]
  const rootPc = noteNamePc(rootName)
  return quality.intervals.map((interval, i) => {
    const degree = quality.degrees[i]
    const pc = mod12(rootPc + interval)
    return { degree, pc, name: spellChordTone(rootName, degree, pc) }
  })
}
