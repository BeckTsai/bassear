import { mod12 } from './pitch'

export type CycleDirection = 'asc' | 'desc'

/**
 * 五度圈 12 根音序列。
 * 上行＝加四度（C→F→B♭…，書中 Cycle of Fifths 的行進方向）；
 * 下行＝加五度（C→G→D…）。
 */
export function circleOfFifths(
  direction: CycleDirection,
  startPc: number,
): number[] {
  const step = direction === 'asc' ? 5 : 7
  return Array.from({ length: 12 }, (_, i) => mod12(startPc + step * i))
}
