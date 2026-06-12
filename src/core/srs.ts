/** SRS 狀態（PLAN.md §6 SrsItem，簡化版 Leitner box） */
export interface SrsItem {
  itemKey: string
  /** 1–5 */
  box: number
  /** 下次到期時間（epoch ms） */
  nextDue: number
}

const DAY = 86_400_000

/** box → 複習間隔（索引 = box；box1 = 10 分鐘） */
export const BOX_INTERVALS_MS = [
  0,
  10 * 60_000,
  DAY,
  3 * DAY,
  7 * DAY,
  14 * DAY,
] as const

/** 答對升一級（封頂 5）、答錯退回 box 1 */
export function reviewItem(
  prev: SrsItem | null,
  itemKey: string,
  correct: boolean,
  now: number,
): SrsItem {
  const box = correct ? Math.min((prev?.box ?? 0) + 1, 5) : 1
  return { itemKey, box, nextDue: now + BOX_INTERVALS_MS[box] }
}

/** 沒練過或已過期都算到期（出題優先） */
export function isDue(item: SrsItem | undefined, now: number): boolean {
  return !item || item.nextDue <= now
}
