import { describe, expect, test } from 'vitest'
import { buildM4Question, checkM4Answer } from './m4'

describe('buildM4Question（播和弦 → 指定彈某 chord tone）', () => {
  test('依 rng 決定屬性、根音、目標槽位；targetPc 正確', () => {
    // rng 依序：屬性 roll、根音 roll、槽位 roll
    const rolls = [0, 10 / 12, 0.6]
    const question = buildM4Question(() => rolls.shift() ?? 0)
    expect(question.quality).toBe('maj7') // roll 0 → 第一個屬性
    expect(question.rootPc).toBe(10) // B♭
    // 0.6 × 4 = 2.4 → 槽位 2（5th）
    expect(question.degreeLabel).toBe('5')
    expect(question.targetPc).toBe((10 + 7) % 12) // F
    expect(question.chordMidis).toHaveLength(4)
  })

  test('槽位 0 的標籤為 R', () => {
    const rolls = [0, 0, 0]
    expect(buildM4Question(() => rolls.shift() ?? 0).degreeLabel).toBe('R')
  })
})

describe('checkM4Answer（八度不限，pitch class 比對）', () => {
  test('任何八度的目標音都算對', () => {
    expect(checkM4Answer(36, 0)).toBe(true) // C2
    expect(checkM4Answer(60, 0)).toBe(true) // C4
    expect(checkM4Answer(37, 0)).toBe(false) // C♯
  })
})
