import { describe, expect, test } from 'vitest'
import {
  ROOT_SPELLINGS,
  formatNoteName,
  noteNamePc,
  spellChordTone,
  toPractical,
  writtenOctaveForMidi,
} from './spelling'

describe('ROOT_SPELLINGS（書中慣用 12 根音拼法）', () => {
  test('pc 10 拼 B♭ 不拼 A♯', () => {
    expect(ROOT_SPELLINGS[10]).toEqual({ letter: 'B', accidental: -1 })
  })

  test('pc 6 拼 F♯ 不拼 G♭', () => {
    expect(ROOT_SPELLINGS[6]).toEqual({ letter: 'F', accidental: 1 })
  })

  test('12 個根音的 pc 與拼法一致', () => {
    for (let pc = 0; pc < 12; pc++) {
      expect(noteNamePc(ROOT_SPELLINGS[pc])).toBe(pc)
    }
  })
})

describe('spellChordTone（字母由度數決定，再補升降）', () => {
  const C = { letter: 'C', accidental: 0 } as const

  test('C 的大三度（pc 4）拼 E', () => {
    expect(spellChordTone(C, 3, 4)).toEqual({ letter: 'E', accidental: 0 })
  })

  test('Cm7♭5 的 ♭5（pc 6）拼 G♭ 不拼 F♯', () => {
    expect(spellChordTone(C, 5, 6)).toEqual({ letter: 'G', accidental: -1 })
  })

  test('Cdim7 的 dim7（pc 9）拼 B𝄫 不拼 A', () => {
    expect(spellChordTone(C, 7, 9)).toEqual({ letter: 'B', accidental: -2 })
  })

  test('CAugMaj7 的 ♯5（pc 8）拼 G♯', () => {
    expect(spellChordTone(C, 5, 8)).toEqual({ letter: 'G', accidental: 1 })
  })

  const Fs = { letter: 'F', accidental: 1 } as const

  test('F♯Maj7 的大七度（pc 5）拼 E♯ 不拼 F', () => {
    expect(spellChordTone(Fs, 7, 5)).toEqual({ letter: 'E', accidental: 1 })
  })

  test('F♯ 的大三度（pc 10）拼 A♯', () => {
    expect(spellChordTone(Fs, 3, 10)).toEqual({ letter: 'A', accidental: 1 })
  })

  test('根音度數（1）原樣回傳拼法', () => {
    expect(spellChordTone(Fs, 1, 6)).toEqual({ letter: 'F', accidental: 1 })
  })

  test('Cm6 的大六度（pc 9）拼 A 不拼 B𝄫', () => {
    expect(spellChordTone(C, 6, 9)).toEqual({ letter: 'A', accidental: 0 })
  })
})

describe('toPractical（實用拼法：重升重降改寫為等音）', () => {
  test('B𝄫 → A', () => {
    expect(toPractical({ letter: 'B', accidental: -2 })).toEqual({
      letter: 'A',
      accidental: 0,
    })
  })

  test('F𝄪 → G', () => {
    expect(toPractical({ letter: 'F', accidental: 2 })).toEqual({
      letter: 'G',
      accidental: 0,
    })
  })

  test('單升降與本位音不改寫', () => {
    expect(toPractical({ letter: 'G', accidental: -1 })).toEqual({
      letter: 'G',
      accidental: -1,
    })
    expect(toPractical({ letter: 'E', accidental: 0 })).toEqual({
      letter: 'E',
      accidental: 0,
    })
  })
})

describe('formatNoteName', () => {
  test('升降記號符號正確', () => {
    expect(formatNoteName({ letter: 'B', accidental: -1 })).toBe('B♭')
    expect(formatNoteName({ letter: 'F', accidental: 1 })).toBe('F♯')
    expect(formatNoteName({ letter: 'B', accidental: -2 })).toBe('B𝄫')
    expect(formatNoteName({ letter: 'F', accidental: 2 })).toBe('F𝄪')
    expect(formatNoteName({ letter: 'C', accidental: 0 })).toBe('C')
  })
})

describe('midiDisplayName（MIDI → 慣用拼法＋八度）', () => {
  test('MIDI 34 → B♭1、MIDI 60 → C4、MIDI 23 → B0', async () => {
    const { midiDisplayName } = await import('./spelling')
    expect(midiDisplayName(34)).toBe('B♭1')
    expect(midiDisplayName(60)).toBe('C4')
    expect(midiDisplayName(23)).toBe('B0')
  })
})

describe('writtenOctaveForMidi（記譜八度跟著字母走）', () => {
  test('C4 = MIDI 60 → 八度 4', () => {
    expect(writtenOctaveForMidi({ letter: 'C', accidental: 0 }, 60)).toBe(4)
  })

  test('B𝄫（聲音 = A）記譜八度跟 B 字母：MIDI 57（A3）寫成 B𝄫3', () => {
    expect(writtenOctaveForMidi({ letter: 'B', accidental: -2 }, 57)).toBe(3)
  })

  test('B♯（聲音 = C）：MIDI 60（C4）寫成 B♯3', () => {
    expect(writtenOctaveForMidi({ letter: 'B', accidental: 1 }, 60)).toBe(3)
  })

  test('C♭（聲音 = B）：MIDI 59（B3）寫成 C♭4', () => {
    expect(writtenOctaveForMidi({ letter: 'C', accidental: -1 }, 59)).toBe(4)
  })
})
