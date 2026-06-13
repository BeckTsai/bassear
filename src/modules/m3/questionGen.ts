import { padVoicing } from '../../audio/voicing'
import { lowestRootMidi } from '../../core/generator'
import { QUALITIES, QUALITY_IDS, type QualityId } from '../../core/qualities'
import type { HeatmapGrid } from '../../storage/heatmap'

export interface M3Question {
  quality: QualityId
  rootPc: number
  /** 原位中音域 voicing（播放用） */
  midis: number[]
}

interface WeightedItem<T> {
  value: T
  weight: number
}

/** 依權重抽選；roll ∈ [0,1)。權重全 0 時退化為均勻 */
export function pickWeighted<T>(items: WeightedItem<T>[], roll: number): T {
  const total = items.reduce((sum, item) => sum + item.weight, 0)
  if (total === 0) {
    return items[Math.min(Math.floor(roll * items.length), items.length - 1)]
      .value
  }
  let cumulative = 0
  for (const item of items) {
    cumulative += item.weight
    if (roll * total < cumulative) return item.value
  }
  return items[items.length - 1].value
}

/**
 * 出題：與 M1 進度連動——彈過的屬性權重 = 1 + 練習次數（PLAN.md M3）；
 * SRS 到期的屬性再加權 +10（優先複習）。
 * rng 注入以利測試（依序消耗：屬性、根音）。
 */
export function buildQuestion(
  grid: HeatmapGrid,
  rng: () => number,
  dueQualities?: ReadonlySet<QualityId>,
): M3Question {
  const quality = pickWeighted(
    QUALITY_IDS.map((id) => ({
      value: id,
      weight:
        1 +
        (grid[id]?.reduce((sum, count) => sum + count, 0) ?? 0) +
        (dueQualities?.has(id) ? 10 : 0),
    })),
    rng(),
  )
  const rootPc = Math.min(Math.floor(rng() * 12), 11)
  return {
    quality,
    rootPc,
    midis: padVoicing(
      lowestRootMidi(rootPc) + 12,
      QUALITIES[quality].intervals,
    ),
  }
}
