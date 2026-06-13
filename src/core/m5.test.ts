import { describe, expect, test } from 'vitest'
import {
  AP_COOLDOWN_MS,
  AP_RANGE,
  checkApPass,
  cooldownUntil,
  nextApQuestion,
  trailingPerfect,
  type ApRound,
} from './m5'

describe('nextApQuestion（Wong 2025 協議出題）', () => {
  test('音域 C2–B4（跨 3 個八度）', () => {
    const question = nextApQuestion(null, () => 0)
    expect(question.midi).toBe(AP_RANGE.min)
    const top = nextApQuestion(null, () => 0.999)
    expect(top.midi).toBe(AP_RANGE.max)
  })

  test('相鄰題間隔必須 > 1 個八度', () => {
    for (const roll of [0, 0.3, 0.5, 0.7, 0.999]) {
      const question = nextApQuestion(50, () => roll)
      expect(Math.abs(question.midi - 50)).toBeGreaterThan(12)
    }
  })

  test('pc 與 midi 一致', () => {
    const question = nextApQuestion(null, () => 0.5)
    expect(question.pc).toBe(question.midi % 12)
  })
})

const NOW = 1_700_000_000_000
const H12 = 12 * 3_600_000

function rounds(specs: Array<[number, boolean]>): ApRound[] {
  return specs.map(([ts, perfect]) => ({ ts, perfect }))
}

describe('通關判定：12 半音連續 4 輪全對＋第 3–4 輪間 12 小時冷卻', () => {
  test('trailingPerfect 從尾端數連續全對輪數', () => {
    expect(
      trailingPerfect(rounds([[1, true], [2, false], [3, true], [4, true]])),
    ).toBe(2)
    expect(trailingPerfect([])).toBe(0)
  })

  test('4 輪全對且第 3–4 輪間隔 ≥ 12 小時 → 通關', () => {
    expect(
      checkApPass(
        rounds([
          [NOW, true],
          [NOW + 1000, true],
          [NOW + 2000, true],
          [NOW + 2000 + H12, true],
        ]),
      ),
    ).toBe(true)
  })

  test('4 輪全對但間隔不足 12 小時 → 未通關', () => {
    expect(
      checkApPass(
        rounds([
          [NOW, true],
          [NOW + 1, true],
          [NOW + 2, true],
          [NOW + 3, true],
        ]),
      ),
    ).toBe(false)
  })

  test('只有 3 輪全對 → 未通關，cooldownUntil 回傳冷卻結束時間', () => {
    const three = rounds([
      [NOW, true],
      [NOW + 1, true],
      [NOW + 2, true],
    ])
    expect(checkApPass(three)).toBe(false)
    expect(cooldownUntil(three, NOW + 3)).toBe(NOW + 2 + AP_COOLDOWN_MS)
    // 冷卻已過 → null（可以打第 4 輪）
    expect(cooldownUntil(three, NOW + 2 + H12 + 1)).toBeNull()
  })

  test('未滿 3 輪連續全對 → 無冷卻限制', () => {
    expect(cooldownUntil(rounds([[NOW, true]]), NOW)).toBeNull()
  })
})
