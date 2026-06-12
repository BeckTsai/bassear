import { describe, expect, test } from 'vitest'
import { accuracy, applyPlayedNote, createVerifyState } from './verify'

const expected = [36, 40, 43, 47] // Cmaj7 R357

describe('逐音驗證（音高＋順序）', () => {
  test('依序彈對 → 逐音推進並完成', () => {
    let state = createVerifyState(expected.length)
    expect(state.index).toBe(0)
    expect(state.done).toBe(false)

    for (const midi of expected) {
      state = applyPlayedNote(state, expected, midi)
    }
    expect(state.index).toBe(4)
    expect(state.done).toBe(true)
    expect(state.results).toEqual(['correct', 'correct', 'correct', 'correct'])
    expect(state.wrongCount).toBe(0)
  })

  test('彈錯不推進，記錄錯誤次數與錯音', () => {
    let state = createVerifyState(expected.length)
    state = applyPlayedNote(state, expected, 38) // 應彈 36 卻彈 38
    expect(state.index).toBe(0)
    expect(state.wrongCount).toBe(1)
    expect(state.lastWrongMidi).toBe(38)
    expect(state.results[0]).toBe('pending')
  })

  test('錯後彈對 → 推進且清除錯音標記', () => {
    let state = createVerifyState(expected.length)
    state = applyPlayedNote(state, expected, 38)
    state = applyPlayedNote(state, expected, 36)
    expect(state.index).toBe(1)
    expect(state.lastWrongMidi).toBeNull()
    expect(state.results[0]).toBe('correct')
  })

  test('完成後再彈忽略（狀態不變）', () => {
    let state = createVerifyState(1)
    state = applyPlayedNote(state, [36], 36)
    const after = applyPlayedNote(state, [36], 40)
    expect(after).toEqual(state)
  })

  test('accuracy：對 3 錯 1 → 75%', () => {
    let state = createVerifyState(expected.length)
    state = applyPlayedNote(state, expected, 36)
    state = applyPlayedNote(state, expected, 99) // 錯
    state = applyPlayedNote(state, expected, 40)
    state = applyPlayedNote(state, expected, 43)
    expect(accuracy(state)).toBeCloseTo(0.75, 6)
  })

  test('尚未作答時 accuracy 為 null', () => {
    expect(accuracy(createVerifyState(4))).toBeNull()
  })
})
