import { describe, expect, test } from 'vitest'
import { toVexAccidental, toVexKey } from './vexKeys'

describe('toVexKey（PatternNote → VexFlow key 字串）', () => {
  test('C2 → "c/2"', () => {
    expect(toVexKey({ letter: 'C', accidental: 0 }, 36)).toBe('c/2')
  })

  test('B♭1 → "bb/1"（記譜八度跟字母）', () => {
    expect(toVexKey({ letter: 'B', accidental: -1 }, 34)).toBe('bb/1')
  })

  test('F♯2 → "f#/2"', () => {
    expect(toVexKey({ letter: 'F', accidental: 1 }, 42)).toBe('f#/2')
  })

  test('B𝄫2（聲音 A2 = MIDI 45）→ "bbb/2"', () => {
    expect(toVexKey({ letter: 'B', accidental: -2 }, 45)).toBe('bbb/2')
  })

  test('E♯1（聲音 F1 = MIDI 29）→ "e#/1"', () => {
    expect(toVexKey({ letter: 'E', accidental: 1 }, 29)).toBe('e#/1')
  })
})

describe('toVexAccidental（升降記號圖形代碼）', () => {
  test.each([
    [-2, 'bb'],
    [-1, 'b'],
    [1, '#'],
    [2, '##'],
  ])('%i → "%s"', (accidental, code) => {
    expect(toVexAccidental(accidental)).toBe(code)
  })

  test('本位音（0）不需要記號 → null', () => {
    expect(toVexAccidental(0)).toBeNull()
  })
})
