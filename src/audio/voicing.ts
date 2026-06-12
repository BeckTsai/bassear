/** pad 和弦根音的目標音域：C3–B3（48–59） */
const PAD_ROOT_MIN = 48
const PAD_ROOT_MAX = 59

/**
 * 把和弦 pad 的 voicing 移到中音域：根音先搬進 C3–B3，
 * 再疊上屬性音程。低音域留給 bass 本體，避免混濁。
 */
export function padVoicing(
  rootMidi: number,
  intervals: readonly number[],
): number[] {
  let root = rootMidi
  while (root < PAD_ROOT_MIN) root += 12
  while (root > PAD_ROOT_MAX) root -= 12
  return intervals.map((interval) => root + interval)
}
