import { describe, expect, test } from 'vitest'
import { padVoicing } from './voicing'

describe('padVoicing（pad 和弦移到中音域，避免低音域混濁）', () => {
  test('低根音（C1=24）抬到 C3（48）再疊音程', () => {
    expect(padVoicing(24, [0, 4, 7, 11])).toEqual([48, 52, 55, 59])
  })

  test('B♭1（34）抬到 B♭3（58）', () => {
    expect(padVoicing(34, [0, 3, 6, 9])).toEqual([58, 61, 64, 67])
  })

  test('過高的根音（C4=60）降回 C3–B3 區間', () => {
    expect(padVoicing(60, [0, 3, 7, 10])[0]).toBe(48)
  })

  test('根音已在 C3–B3 區間則不動', () => {
    expect(padVoicing(50, [0, 4, 7, 10])[0]).toBe(50)
  })
})
