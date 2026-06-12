import { describe, expect, test } from 'vitest'
import { freqToMidi, midiToFreq } from './freq'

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

describe('freqToMidi（頻率 → 最近 MIDI ＋ cents 偏差）', () => {
  test('440Hz → A4（MIDI 69）、0 cents', () => {
    expect(freqToMidi(440, 440)).toEqual({ midi: 69, cents: 0 })
  })

  test('30.87Hz → B0（MIDI 23），接近 0 cents', () => {
    const result = freqToMidi(30.87, 440)
    expect(result.midi).toBe(23)
    expect(Math.abs(result.cents)).toBeLessThan(1)
  })

  test('偏高 25 cents：A4 與 B♭4 之間偏 A4 側', () => {
    const freq = 440 * 2 ** (25 / 1200)
    const result = freqToMidi(freq, 440)
    expect(result.midi).toBe(69)
    expect(result.cents).toBeCloseTo(25, 5)
  })

  test('偏低時 cents 為負', () => {
    const freq = 440 * 2 ** (-30 / 1200)
    const result = freqToMidi(freq, 440)
    expect(result.midi).toBe(69)
    expect(result.cents).toBeCloseTo(-30, 5)
  })

  test('與 midiToFreq 互逆（A4=442 基準）', () => {
    for (const midi of [23, 36, 50, 67]) {
      const result = freqToMidi(midiToFreq(midi, 442), 442)
      expect(result.midi).toBe(midi)
      expect(Math.abs(result.cents)).toBeLessThan(1e-9)
    }
  })
})
