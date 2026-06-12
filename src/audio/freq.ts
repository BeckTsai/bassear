/** MIDI → 頻率（Hz），以可調的 A4 基準頻率換算（預設 440） */
export function midiToFreq(midi: number, a4: number): number {
  return a4 * 2 ** ((midi - 69) / 12)
}

/** 頻率 → 最近的 MIDI 音＋cents 偏差（-50 ~ +50） */
export function freqToMidi(
  freq: number,
  a4: number,
): { midi: number; cents: number } {
  const exact = 69 + 12 * Math.log2(freq / a4)
  const midi = Math.round(exact)
  return { midi, cents: (exact - midi) * 100 }
}
