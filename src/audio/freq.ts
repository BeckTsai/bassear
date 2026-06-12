/** MIDI → 頻率（Hz），以可調的 A4 基準頻率換算（預設 440） */
export function midiToFreq(midi: number, a4: number): number {
  return a4 * 2 ** ((midi - 69) / 12)
}
