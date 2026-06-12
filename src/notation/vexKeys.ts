import { writtenOctaveForMidi, type NoteName } from '../core/spelling'

const VEX_ACCIDENTALS: Record<number, string> = {
  [-2]: 'bb',
  [-1]: 'b',
  1: '#',
  2: '##',
}

/** VexFlow key 字串，如 "bb/1"（B♭1）；八度跟著字母走 */
export function toVexKey(name: NoteName, midi: number): string {
  const accidental = VEX_ACCIDENTALS[name.accidental] ?? ''
  const octave = writtenOctaveForMidi(name, midi)
  return `${name.letter.toLowerCase()}${accidental}/${octave}`
}

/** VexFlow Accidental 圖形代碼；本位音回傳 null（不畫記號） */
export function toVexAccidental(accidental: number): string | null {
  if (accidental === 0) return null
  const code = VEX_ACCIDENTALS[accidental]
  if (!code) throw new Error(`不支援的升降記號數：${accidental}`)
  return code
}
