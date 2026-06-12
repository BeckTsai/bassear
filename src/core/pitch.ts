/** 音高表示：pitch class（0–11，C=0）＋科學音高記號八度 */
export interface Pitch {
  pc: number
  octave: number
}

/** 5 弦 bass 最低音 B0 */
export const MIDI_MIN = 23
/** 偵測音域上限 G4 */
export const MIDI_MAX = 67

export function toMidi(pitch: Pitch): number {
  return (pitch.octave + 1) * 12 + pitch.pc
}

export function fromMidi(midi: number): Pitch {
  if (!Number.isInteger(midi) || midi < 0 || midi > 127) {
    throw new Error(`MIDI 值超出範圍：${midi}`)
  }
  return { pc: midi % 12, octave: Math.floor(midi / 12) - 1 }
}

export function mod12(n: number): number {
  return ((n % 12) + 12) % 12
}
