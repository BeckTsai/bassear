/** 逐音驗證狀態（M1 視奏驗證；M4/M6 共用此引擎） */
export interface VerifyState {
  /** 下一個目標音的索引 */
  index: number
  results: ReadonlyArray<'pending' | 'correct'>
  wrongCount: number
  /** 最近一次彈錯的音（彈對後清除） */
  lastWrongMidi: number | null
  done: boolean
}

export function createVerifyState(length: number): VerifyState {
  return {
    index: 0,
    results: Array.from({ length }, () => 'pending'),
    wrongCount: 0,
    lastWrongMidi: null,
    done: length === 0,
  }
}

/** 彈對推進、彈錯記錄但停在原地；完成後忽略後續輸入 */
export function applyPlayedNote(
  state: VerifyState,
  expectedMidis: readonly number[],
  playedMidi: number,
): VerifyState {
  if (state.done) return state

  if (playedMidi !== expectedMidis[state.index]) {
    return {
      ...state,
      wrongCount: state.wrongCount + 1,
      lastWrongMidi: playedMidi,
    }
  }

  const index = state.index + 1
  return {
    ...state,
    index,
    results: state.results.map((result, i) =>
      i === state.index ? 'correct' : result,
    ),
    lastWrongMidi: null,
    done: index === expectedMidis.length,
  }
}

/** 命中率：對 ÷（對＋錯）；尚未作答回傳 null */
export function accuracy(state: VerifyState): number | null {
  const correct = state.results.filter((r) => r === 'correct').length
  const total = correct + state.wrongCount
  return total === 0 ? null : correct / total
}
