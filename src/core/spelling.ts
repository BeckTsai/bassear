import { fromMidi, mod12 } from './pitch'

export type Letter = 'A' | 'B' | 'C' | 'D' | 'E' | 'F' | 'G'

/** 音名拼法：字母＋升降記號數（-2=𝄫 … +2=𝄪） */
export interface NoteName {
  letter: Letter
  accidental: number
}

/** 和弦音度數（七和弦四音；m6 的第四音是 6 度） */
export type Degree = 1 | 3 | 5 | 6 | 7

const LETTERS: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']

const LETTER_PC: Record<Letter, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

/** 書中慣用 12 根音拼法：C F B♭ E♭ A♭ D♭ F♯ B E A D G（依 pc 索引） */
export const ROOT_SPELLINGS: readonly NoteName[] = [
  { letter: 'C', accidental: 0 },
  { letter: 'D', accidental: -1 },
  { letter: 'D', accidental: 0 },
  { letter: 'E', accidental: -1 },
  { letter: 'E', accidental: 0 },
  { letter: 'F', accidental: 0 },
  { letter: 'F', accidental: 1 },
  { letter: 'G', accidental: 0 },
  { letter: 'A', accidental: -1 },
  { letter: 'A', accidental: 0 },
  { letter: 'B', accidental: -1 },
  { letter: 'B', accidental: 0 },
]

export function noteNamePc(name: NoteName): number {
  return mod12(LETTER_PC[name.letter] + name.accidental)
}

/** 度數 → 根音字母往上幾個字母（3rd=+2、5th=+4、6th=+5、7th=+6） */
const DEGREE_LETTER_OFFSET: Record<Degree, number> = {
  1: 0,
  3: 2,
  5: 4,
  6: 5,
  7: 6,
}

/**
 * 依 PLAN.md §3.2：字母名由度數決定，再依半音差補升降記號。
 * 例：Cm7♭5 的 ♭5 拼 G♭ 不拼 F♯；Cdim7 的 dim7 拼 B𝄫。
 */
export function spellChordTone(
  root: NoteName,
  degree: Degree,
  targetPc: number,
): NoteName {
  const rootIndex = LETTERS.indexOf(root.letter)
  const letter = LETTERS[(rootIndex + DEGREE_LETTER_OFFSET[degree]) % 7]
  // 半音差正規化到 [-6, +5]，落在 [-2, +2] 才是合法拼法
  const diff = mod12(targetPc - LETTER_PC[letter] + 6) - 6
  if (diff < -2 || diff > 2) {
    throw new Error(
      `無法拼寫：根音 ${formatNoteName(root)} 第 ${degree} 音 pc=${targetPc}（需要 ${diff} 個升降）`,
    )
  }
  return { letter, accidental: diff }
}

/** 實用拼法：重升重降改寫為等音（B𝄫→A、F𝄪→G），單升降以下不變 */
export function toPractical(name: NoteName): NoteName {
  if (Math.abs(name.accidental) < 2) return name
  const pc = noteNamePc(name)
  const natural = LETTERS.find((letter) => LETTER_PC[letter] === pc)
  if (natural) return { letter: natural, accidental: 0 }
  // 等音不是本位音（如 C𝄪 = D… 必為本位音；理論上不會到這裡）
  const sharp = LETTERS.find((letter) => LETTER_PC[letter] === mod12(pc - 1))
  if (!sharp) throw new Error(`無法改寫實用拼法：${formatNoteName(name)}`)
  return { letter: sharp, accidental: 1 }
}

const ACCIDENTAL_SYMBOLS: Record<number, string> = {
  [-2]: '𝄫',
  [-1]: '♭',
  0: '',
  1: '♯',
  2: '𝄪',
}

export function formatNoteName(name: NoteName): string {
  const symbol = ACCIDENTAL_SYMBOLS[name.accidental]
  if (symbol === undefined) {
    throw new Error(`不支援的升降記號數：${name.accidental}`)
  }
  return `${name.letter}${symbol}`
}

/** MIDI → 顯示名稱（慣用拼法＋科學音高八度），如 34 → "B♭1"（UI 顯示用） */
export function midiDisplayName(midi: number): string {
  const { pc, octave } = fromMidi(midi)
  return `${formatNoteName(ROOT_SPELLINGS[pc])}${octave}`
}

/**
 * 記譜八度跟著「字母」走：B♯3 與 C4 同音高（MIDI 60）但寫在不同八度。
 * 滿足 midi = (octave + 1) * 12 + letterPc + accidental。
 */
export function writtenOctaveForMidi(name: NoteName, midi: number): number {
  return (midi - LETTER_PC[name.letter] - name.accidental) / 12 - 1
}
