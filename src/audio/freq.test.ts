import { describe, expect, test } from 'vitest'
import { midiToFreq } from './freq'

describe('midiToFreq（可調 A4 基準頻率）', () => {
  test('A4（MIDI 69）在 440Hz 基準 = 440', () => {
    expect(midiToFreq(69, 440)).toBe(440)
  })

  test('中央 C（MIDI 60）在 440Hz 基準 ≈ 261.63', () => {
    expect(midiToFreq(60, 440)).toBeCloseTo(261.626, 2)
  })

  test('B0（MIDI 23，5 弦最低音）≈ 30.87', () => {
    expect(midiToFreq(23, 440)).toBeCloseTo(30.868, 2)
  })

  test('基準改 442Hz 時整體等比例升高', () => {
    expect(midiToFreq(69, 442)).toBe(442)
    expect(midiToFreq(57, 442)).toBeCloseTo(221, 3)
  })

  test('八度關係：+12 半音 = 頻率 ×2', () => {
    expect(midiToFreq(81, 440)).toBeCloseTo(880, 6)
  })
})
