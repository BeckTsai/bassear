import { describe, expect, test } from 'vitest'
import { fromMidi, toMidi } from './pitch'

describe('toMidi', () => {
  test('C4（中央 C）= MIDI 60', () => {
    expect(toMidi({ pc: 0, octave: 4 })).toBe(60)
  })

  test('B0（5 弦 bass 最低音）= MIDI 23', () => {
    expect(toMidi({ pc: 11, octave: 0 })).toBe(23)
  })

  test('E1（4 弦 bass 最低音）= MIDI 28', () => {
    expect(toMidi({ pc: 4, octave: 1 })).toBe(28)
  })
})

describe('fromMidi', () => {
  test('MIDI 60 → C4', () => {
    expect(fromMidi(60)).toEqual({ pc: 0, octave: 4 })
  })

  test('MIDI 23 → B0', () => {
    expect(fromMidi(23)).toEqual({ pc: 11, octave: 0 })
  })

  test('toMidi 與 fromMidi 互逆（B0–G4 全音域）', () => {
    for (let midi = 23; midi <= 67; midi++) {
      expect(toMidi(fromMidi(midi))).toBe(midi)
    }
  })
})
