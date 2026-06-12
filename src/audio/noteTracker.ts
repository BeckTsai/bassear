import { freqToMidi } from './freq'

/** 一幀偵測結果（來自 pitchy findPitch） */
export interface DetectionFrame {
  freq: number | null
  /** MPM 清晰度 0–1 */
  clarity: number
  timeMs: number
}

export interface TrackerConfig {
  /** clarity 低於此值的幀視為無效 */
  clarityThreshold: number
  /** 連續同音幀數達標才確認音符（防暫態誤判） */
  minFrames: number
  /** 連續無效幀數達標即釋放，之後同音可重新觸發 */
  silenceFrames: number
  /** 先驗音域下緣（Hz）——B0 = 30.87，倍頻誤判防護 */
  minFreq: number
  /** 先驗音域上緣（Hz）——G4 = 392 */
  maxFreq: number
  /** A4 基準頻率 */
  a4: number
}

export const DEFAULT_TRACKER_CONFIG: TrackerConfig = {
  clarityThreshold: 0.9,
  minFrames: 3,
  silenceFrames: 5,
  minFreq: 28,
  maxFreq: 420,
  a4: 440,
}

export interface TrackerState {
  candidateMidi: number | null
  candidateFrames: number
  activeMidi: number | null
  invalidFrames: number
}

export const initialTrackerState: TrackerState = {
  candidateMidi: null,
  candidateFrames: 0,
  activeMidi: null,
  invalidFrames: 0,
}

/** 確認的音符事件 */
export interface NoteEvent {
  midi: number
  freq: number
  cents: number
  timeMs: number
}

/**
 * 逐幀整流：把偵測幀餵進狀態機，回傳新狀態與（若有）確認的音符事件。
 * 純函式——同一狀態＋同一幀必得同一結果，方便測試與重播。
 */
export function trackFrame(
  state: TrackerState,
  frame: DetectionFrame,
  config: TrackerConfig,
): { state: TrackerState; event: NoteEvent | null } {
  const isValid =
    frame.freq !== null &&
    frame.clarity >= config.clarityThreshold &&
    frame.freq >= config.minFreq &&
    frame.freq <= config.maxFreq

  if (!isValid) {
    const invalidFrames = state.invalidFrames + 1
    return {
      state: {
        ...state,
        candidateMidi: null,
        candidateFrames: 0,
        invalidFrames,
        // 靜音夠久就釋放，讓同一個音可以重新觸發
        activeMidi:
          invalidFrames >= config.silenceFrames ? null : state.activeMidi,
      },
      event: null,
    }
  }

  const { midi, cents } = freqToMidi(frame.freq!, config.a4)
  const candidateFrames =
    midi === state.candidateMidi ? state.candidateFrames + 1 : 1

  const confirmed =
    candidateFrames >= config.minFrames && midi !== state.activeMidi

  return {
    state: {
      candidateMidi: midi,
      candidateFrames,
      activeMidi: confirmed ? midi : state.activeMidi,
      invalidFrames: 0,
    },
    event: confirmed
      ? { midi, freq: frame.freq!, cents, timeMs: frame.timeMs }
      : null,
  }
}
