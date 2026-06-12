import { describe, expect, test } from 'vitest'
import {
  adaptTier,
  buildM2Question,
  cadenceChords,
  degreesForTier,
} from './m2'

describe('degreesForTier（難度階梯）', () => {
  test('tier 1：1-3-5（小調 3 為 ♭3）', () => {
    expect(degreesForTier(1, 'major').map((d) => d.semitone)).toEqual([0, 4, 7])
    expect(degreesForTier(1, 'minor').map((d) => d.semitone)).toEqual([0, 3, 7])
    expect(degreesForTier(1, 'minor')[1].label).toBe('♭3')
  })

  test('tier 2：全部 7 個自然音級', () => {
    expect(degreesForTier(2, 'major').map((d) => d.semitone)).toEqual([
      0, 2, 4, 5, 7, 9, 11,
    ])
    expect(degreesForTier(2, 'minor').map((d) => d.semitone)).toEqual([
      0, 2, 3, 5, 7, 8, 10,
    ])
  })

  test('tier 3：12 個半音級數', () => {
    const labels = degreesForTier(3, 'major').map((d) => d.label)
    expect(labels).toHaveLength(12)
    expect(labels).toContain('♯4')
    expect(labels).toContain('♭7')
  })
})

describe('cadenceChords（I–IV–V–I 建立調性）', () => {
  test('C 大調：4 個和弦、首尾同為 I 級三和弦', () => {
    const chords = cadenceChords(0, 'major')
    expect(chords).toHaveLength(4)
    expect(chords[0]).toEqual(chords[3])
    // I 級大三和弦的音程結構
    const [r, third, fifth] = chords[0]
    expect(third - r).toBe(4)
    expect(fifth - r).toBe(7)
  })

  test('A 小調：I 級為小三和弦、V 級用大三和弦（和聲小調屬和弦）', () => {
    const chords = cadenceChords(9, 'minor')
    expect(chords[0][1] - chords[0][0]).toBe(3)
    expect(chords[2][1] - chords[2][0]).toBe(4)
  })

  test('IV 與 V 級根音正確（相對主音 +5、+7 半音）', () => {
    const chords = cadenceChords(0, 'major')
    expect((chords[1][0] - chords[0][0] + 12) % 12).toBe(5)
    expect((chords[2][0] - chords[0][0] + 12) % 12).toBe(7)
  })
})

describe('buildM2Question', () => {
  test('依 rng 取級數與八度，音高 pc = 主音 + 級數半音', () => {
    const rolls = [0.4, 0]
    const question = buildM2Question(0, 'major', 2, () => rolls.shift() ?? 0)
    // 0.4 × 7 = 2.8 → 第 3 個自然音級（3，半音 4）
    expect(question.degree.label).toBe('3')
    expect(question.midi % 12).toBe(4)
    // 音域限制在 bass 區（C2–B3）
    expect(question.midi).toBeGreaterThanOrEqual(36)
    expect(question.midi).toBeLessThanOrEqual(59)
  })
})

describe('adaptTier（自適應難度：>90% 升級、<60% 降級）', () => {
  test('未滿 10 題不調整', () => {
    expect(adaptTier(2, 9, 9)).toBe(2)
  })

  test('10 題以上正確率 >90% 升級（封頂 3）', () => {
    expect(adaptTier(1, 10, 10)).toBe(2)
    expect(adaptTier(3, 19, 20)).toBe(3)
  })

  test('正確率 <60% 降級（最低 1）', () => {
    expect(adaptTier(2, 5, 10)).toBe(1)
    expect(adaptTier(1, 0, 10)).toBe(1)
  })

  test('介於 60–90% 維持原級', () => {
    expect(adaptTier(2, 8, 10)).toBe(2)
  })
})
