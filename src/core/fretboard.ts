import type { PositionWindow } from './generator'

export interface Tuning {
  name: string
  /** 由低弦到高弦的空弦 MIDI */
  openMidis: readonly number[]
}

export const TUNING_5: Tuning = {
  name: '5 弦 BEADG',
  openMidis: [35, 40, 45, 50, 55],
}

export const TUNING_4: Tuning = {
  name: '4 弦 EADG',
  openMidis: [40, 45, 50, 55],
}

export const MAX_FRET = 24

/** string 以 0 為最低弦 */
export interface FretPosition {
  string: number
  fret: number
}

/**
 * 空弦音的同音替代位置（低一條弦的等音格）。
 * 非空弦或已是最低弦時回傳 null。譜面同步顯示用。
 */
export function openStringAlternative(
  position: FretPosition,
  tuning: Tuning,
): FretPosition | null {
  if (position.fret !== 0 || position.string === 0) return null
  const fret =
    tuning.openMidis[position.string] - tuning.openMidis[position.string - 1]
  if (fret > MAX_FRET) return null
  return { string: position.string - 1, fret }
}

function candidatesFor(
  midi: number,
  tuning: Tuning,
  window: PositionWindow,
): FretPosition[] {
  const highFret = window.lowFret + window.span - 1
  return tuning.openMidis.flatMap((open, string) => {
    const fret = midi - open
    if (fret < 0 || fret > MAX_FRET) return []
    // 按弦音須落在把位窗內；空弦不佔指型，一律允許
    if (fret !== 0 && (fret < window.lowFret || fret > highFret)) return []
    return [{ string, fret }]
  })
}

/** 移動成本：換格優先於換弦，平手時偏好低把位 */
function transitionCost(a: FretPosition, b: FretPosition): number {
  const fretMove = a.fret === 0 || b.fret === 0 ? 0 : Math.abs(a.fret - b.fret)
  return fretMove + Math.abs(a.string - b.string) * 0.3
}

function nodeCost(pos: FretPosition): number {
  return pos.fret * 0.1
}

/**
 * 在把位窗內為一串 MIDI 音解出 (string, fret)，
 * 以動態規劃最小化總移動成本；任一音無候選位置回傳 null。
 */
export function solveFingering(
  midis: readonly number[],
  tuning: Tuning,
  window: PositionWindow,
): FretPosition[] | null {
  if (midis.length === 0) return []

  const layers = midis.map((midi) => candidatesFor(midi, tuning, window))
  if (layers.some((layer) => layer.length === 0)) return null

  // dp[i][j] = 走到第 i 音、選第 j 個候選位置的最小成本
  let costs = layers[0].map(nodeCost)
  const backPointers: number[][] = []

  for (let i = 1; i < layers.length; i++) {
    const next = layers[i].map(() => Infinity)
    const pointers = layers[i].map(() => 0)
    for (const [j, pos] of layers[i].entries()) {
      for (const [k, prev] of layers[i - 1].entries()) {
        const cost = costs[k] + transitionCost(prev, pos) + nodeCost(pos)
        if (cost < next[j]) {
          next[j] = cost
          pointers[j] = k
        }
      }
    }
    costs = next
    backPointers.push(pointers)
  }

  // 回溯最佳路徑
  let best = costs.indexOf(Math.min(...costs))
  const path: FretPosition[] = [layers[layers.length - 1][best]]
  for (let i = backPointers.length - 1; i >= 0; i--) {
    best = backPointers[i][best]
    path.unshift(layers[i][best])
  }
  return path
}
