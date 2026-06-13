/**
 * M5 絕對音感訓練（Wong 2025 協議，PLAN.md §4 M5）：
 * 音域跨 3 個八度、相鄰題間隔 >1 個八度、測驗階段無回饋限時作答、
 * 通關＝12 半音連續 4 輪全對且第 3–4 輪間強制 12 小時冷卻。
 */

/** C2–B4 */
export const AP_RANGE = { min: 36, max: 71 } as const

export const AP_COOLDOWN_MS = 12 * 3_600_000

/** 測驗階段限時（PLAN：1.5–2 秒） */
export const AP_ANSWER_TIMEOUT_MS = 2_000

export interface ApQuestion {
  midi: number
  pc: number
}

/** 出題：相鄰題與前一題間隔必須超過一個八度 */
export function nextApQuestion(
  prevMidi: number | null,
  rng: () => number,
): ApQuestion {
  const candidates: number[] = []
  for (let midi = AP_RANGE.min; midi <= AP_RANGE.max; midi++) {
    if (prevMidi === null || Math.abs(midi - prevMidi) > 12) {
      candidates.push(midi)
    }
  }
  const midi =
    candidates[Math.min(Math.floor(rng() * candidates.length), candidates.length - 1)]
  return { midi, pc: midi % 12 }
}

/** 一輪 = 12 個半音各答一題；perfect = 全對 */
export interface ApRound {
  ts: number
  perfect: boolean
}

export function trailingPerfect(rounds: readonly ApRound[]): number {
  let count = 0
  for (let i = rounds.length - 1; i >= 0 && rounds[i].perfect; i--) count++
  return count
}

/** 通關：尾端連續 ≥4 輪全對，且最後兩輪（第 3 與第 4 輪）間隔 ≥ 12 小時 */
export function checkApPass(rounds: readonly ApRound[]): boolean {
  if (trailingPerfect(rounds) < 4) return false
  const last = rounds[rounds.length - 1]
  const third = rounds[rounds.length - 2]
  return last.ts - third.ts >= AP_COOLDOWN_MS
}

/**
 * 冷卻檢查：連續 3 輪全對後，第 4 輪必須等滿 12 小時。
 * 回傳冷卻結束時間；無冷卻限制回傳 null。
 */
export function cooldownUntil(
  rounds: readonly ApRound[],
  now: number,
): number | null {
  if (trailingPerfect(rounds) !== 3) return null
  const until = rounds[rounds.length - 1].ts + AP_COOLDOWN_MS
  return until > now ? until : null
}
