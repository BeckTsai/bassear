import { mod12 } from './pitch'
import { QUALITIES, spelledChordTones, type QualityId } from './qualities'
import { noteNamePc, type Degree, type Letter, type NoteName } from './spelling'

export type PatternKind =
  | 'adjacent'
  | 'alternating'
  | 'inversions'
  | 'twoOctave'
  | 'approach'

/**
 * 排列以「槽位」定義：0=R、1=3rd、2=5th、3=第四音（7th，m6 為 6th）。
 * 標籤沿用書中寫法（R/3/5/7）。
 */
export interface PatternDef {
  id: string
  label: string
  kind: PatternKind
  /** adjacent：起始槽位 */
  startSlot?: number
  /** adjacent：行進方向 */
  direction?: 'asc' | 'desc'
  /** alternating：槽位演奏順序 */
  slotOrder?: readonly number[]
}

const SLOT_CHARS = ['R', '3', '5', '7'] as const

function adjacentLabel(startSlot: number, direction: 'asc' | 'desc'): string {
  const step = direction === 'asc' ? 1 : -1
  return Array.from(
    { length: 4 },
    (_, k) => SLOT_CHARS[(((startSlot + step * k) % 4) + 4) % 4],
  ).join('')
}

function adjacentPattern(
  startSlot: number,
  direction: 'asc' | 'desc',
): PatternDef {
  return {
    id: `adj-${direction}-${SLOT_CHARS[startSlot]}`,
    label: adjacentLabel(startSlot, direction),
    kind: 'adjacent',
    startSlot,
    direction,
  }
}

/** 書中 pp.37–39 的 10 條交替排列（槽位順序） */
const ALTERNATING_ORDERS: ReadonlyArray<readonly [string, readonly number[]]> =
  [
    ['R537', [0, 2, 1, 3]],
    ['5R73', [2, 0, 3, 1]],
    ['R735', [0, 3, 1, 2]],
    ['537R', [2, 1, 3, 0]],
    ['R375', [0, 1, 3, 2]],
    ['573R', [2, 3, 1, 0]],
    ['3R57', [1, 0, 2, 3]],
    ['7R53', [3, 0, 2, 1]],
    ['735R', [3, 1, 2, 0]],
    ['357R', [1, 2, 3, 0]],
  ]

export const PATTERNS: readonly PatternDef[] = [
  adjacentPattern(0, 'asc'),
  adjacentPattern(1, 'asc'),
  adjacentPattern(2, 'asc'),
  adjacentPattern(3, 'asc'),
  adjacentPattern(0, 'desc'),
  adjacentPattern(3, 'desc'),
  adjacentPattern(2, 'desc'),
  adjacentPattern(1, 'desc'),
  ...ALTERNATING_ORDERS.map(
    ([label, slotOrder]): PatternDef => ({
      id: `alt-${label}`,
      label,
      kind: 'alternating',
      slotOrder,
    }),
  ),
  {
    id: 'inv-asc',
    label: '轉位上行（R→3→5→7）',
    kind: 'inversions',
    direction: 'asc',
  },
  {
    id: 'inv-desc',
    label: '轉位下行（7→5→3→R）',
    kind: 'inversions',
    direction: 'desc',
  },
  { id: 'two-octave', label: '雙八度跑句', kind: 'twoOctave' },
  { id: 'approach', label: '半音趨近', kind: 'approach' },
]

export function getPattern(id: string): PatternDef {
  const pattern = PATTERNS.find((p) => p.id === id)
  if (!pattern) throw new Error(`未知的排列 id：${id}`)
  return pattern
}

export interface PatternNote {
  midi: number
  degree: Degree
  name: NoteName
  /** 半音趨近音（非和弦音） */
  isApproach?: boolean
}

const LETTER_SEQUENCE: readonly Letter[] = ['C', 'D', 'E', 'F', 'G', 'A', 'B']

/**
 * 趨近音拼法：在「同字母降半音」與「下方字母」兩個候選中取升降記號較少者，
 * 同分取下方字母（升記號側，符合導音慣例）。
 */
function chromaticBelow(target: NoteName): NoteName {
  const targetPc = mod12(noteNamePc(target) - 1)
  const letterBelow =
    LETTER_SEQUENCE[
      (LETTER_SEQUENCE.indexOf(target.letter) + 6) % 7
    ]
  const candidates: NoteName[] = [
    { letter: letterBelow, accidental: accidentalFor(letterBelow, targetPc) },
    { letter: target.letter, accidental: target.accidental - 1 },
  ].filter((name) => Math.abs(name.accidental) <= 2)
  if (candidates.length === 0) {
    throw new Error(`無法拼寫趨近音（目標 ${target.letter}）`)
  }
  return candidates.reduce((best, name) =>
    Math.abs(name.accidental) < Math.abs(best.accidental) ? name : best,
  )
}

const LETTER_PC: Record<Letter, number> = {
  C: 0,
  D: 2,
  E: 4,
  F: 5,
  G: 7,
  A: 9,
  B: 11,
}

function accidentalFor(letter: Letter, targetPc: number): number {
  return mod12(targetPc - LETTER_PC[letter] + 6) - 6
}

/**
 * 把排列實現為實際音高序列。
 * @param rootMidi 框架根音（單八度框架的最低根音位置）
 */
export function realizePattern(
  patternId: string,
  qualityId: QualityId,
  rootPc: number,
  rootMidi: number,
): PatternNote[] {
  const pattern = getPattern(patternId)
  const tones = spelledChordTones(rootPc, qualityId)
  const intervals = QUALITIES[qualityId].intervals
  const frame = tones.map((tone, i) => ({
    midi: rootMidi + intervals[i],
    degree: tone.degree,
    name: tone.name,
  }))

  switch (pattern.kind) {
    case 'adjacent':
      return adjacentCell(frame, pattern.startSlot!, pattern.direction!)
    case 'inversions': {
      // 原位→各轉位串接：上行依 R/3/5/7 起點爬升，下行依 7/5/3/R 下降
      const order = pattern.direction === 'asc' ? [0, 1, 2, 3] : [3, 2, 1, 0]
      return order.flatMap((slot) =>
        adjacentCell(frame, slot, pattern.direction!),
      )
    }
    case 'alternating':
      return pattern.slotOrder!.map((slot) => ({ ...frame[slot] }))
    case 'twoOctave':
      return [
        ...frame.map((note) => ({ ...note })),
        ...frame.map((note) => ({ ...note, midi: note.midi + 12 })),
        { ...frame[0], midi: frame[0].midi + 24 },
      ]
    case 'approach':
      return frame.flatMap((note) => [
        {
          midi: note.midi - 1,
          degree: note.degree,
          name: chromaticBelow(note.name),
          isApproach: true,
        },
        { ...note },
      ])
  }
}

/** 相鄰排列 cell：自起始槽位起，下一音為上/下最近的和弦音 */
function adjacentCell(
  frame: PatternNote[],
  startSlot: number,
  direction: 'asc' | 'desc',
): PatternNote[] {
  const step = direction === 'asc' ? 1 : -1
  const notes: PatternNote[] = [{ ...frame[startSlot] }]
  for (let k = 1; k < 4; k++) {
    const slot = (((startSlot + step * k) % 4) + 4) % 4
    const prev = notes[k - 1].midi
    let midi = frame[slot].midi
    if (step === 1) while (midi <= prev) midi += 12
    else while (midi >= prev) midi -= 12
    notes.push({ ...frame[slot], midi })
  }
  return notes
}

/** 往返句：正向後接逆行（回文，結尾回到起音） */
export function appendRetrograde(notes: PatternNote[]): PatternNote[] {
  return [...notes, ...notes.slice(0, -1).reverse()]
}
