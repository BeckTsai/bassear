import { mod12 } from '../core/pitch'
import type { QualityId } from '../core/qualities'

export interface HeatmapEntry {
  quality: QualityId
  rootPc: number
}

/** quality → 長度 12 的次數陣列（索引 = rootPc） */
export type HeatmapGrid = Partial<Record<QualityId, number[]>>

export function aggregateHeatmap(
  entries: readonly HeatmapEntry[],
): Record<QualityId, number[]> {
  const grid = {} as Record<QualityId, number[]>
  return entries.reduce((acc, entry) => {
    const counts = acc[entry.quality] ?? Array.from({ length: 12 }, () => 0)
    const pc = mod12(entry.rootPc)
    return {
      ...acc,
      [entry.quality]: counts.map((count, i) => (i === pc ? count + 1 : count)),
    }
  }, grid)
}

/** 練習次數 → 0–4 級顯示強度（0、1、2–3、4–7、8+） */
export function heatLevel(count: number): number {
  if (count <= 0) return 0
  if (count === 1) return 1
  if (count < 4) return 2
  if (count < 8) return 3
  return 4
}
