import { describe, expect, test } from 'vitest'
import {
  DEFAULT_TRACKER_CONFIG,
  initialTrackerState,
  trackFrame,
  type DetectionFrame,
  type NoteEvent,
  type TrackerState,
} from './noteTracker'

function feed(
  frames: DetectionFrame[],
  state: TrackerState = initialTrackerState,
): { state: TrackerState; events: NoteEvent[] } {
  const events: NoteEvent[] = []
  for (const frame of frames) {
    const result = trackFrame(state, frame, DEFAULT_TRACKER_CONFIG)
    state = result.state
    if (result.event) events.push(result.event)
  }
  return { state, events }
}

/** A2 = 110Hz（MIDI 45） */
const A2 = (timeMs: number, clarity = 0.97): DetectionFrame => ({
  freq: 110,
  clarity,
  timeMs,
})
/** D3 ≈ 146.83Hz（MIDI 50） */
const D3 = (timeMs: number): DetectionFrame => ({
  freq: 146.83,
  clarity: 0.97,
  timeMs,
})
const silence = (timeMs: number): DetectionFrame => ({
  freq: null,
  clarity: 0,
  timeMs,
})

describe('trackFrame（音符確認狀態機）', () => {
  test('連續 3 幀同音 → 在第 3 幀發出音符事件', () => {
    const { events } = feed([A2(0), A2(20), A2(40)])
    expect(events).toHaveLength(1)
    expect(events[0].midi).toBe(45)
    expect(events[0].timeMs).toBe(40)
  })

  test('只有 2 幀 → 不發事件', () => {
    expect(feed([A2(0), A2(20)]).events).toHaveLength(0)
  })

  test('clarity 低於門檻的幀中斷累積，需重新數滿 3 幀', () => {
    // 第 2 幀無效 → 前面 1 幀作廢，之後重新累積
    expect(feed([A2(0), A2(20, 0.5), A2(40), A2(60)]).events).toHaveLength(0)
    const { events } = feed([A2(0), A2(20, 0.5), A2(40), A2(60), A2(80)])
    expect(events).toHaveLength(1)
    expect(events[0].timeMs).toBe(80)
  })

  test('超出 B0–G4 先驗音域的頻率忽略（倍頻誤判防護）', () => {
    const subBass: DetectionFrame = { freq: 15, clarity: 0.99, timeMs: 0 }
    const tooHigh: DetectionFrame = { freq: 800, clarity: 0.99, timeMs: 20 }
    expect(feed([subBass, tooHigh, subBass]).events).toHaveLength(0)
  })

  test('持續按住同音不重複發事件', () => {
    const frames = Array.from({ length: 10 }, (_, i) => A2(i * 20))
    expect(feed(frames).events).toHaveLength(1)
  })

  test('靜音足夠幀後重彈同音 → 重新觸發', () => {
    const { events } = feed([
      A2(0), A2(20), A2(40),
      silence(60), silence(80), silence(100), silence(120), silence(140),
      A2(160), A2(180), A2(200),
    ])
    expect(events).toHaveLength(2)
    expect(events.map((e) => e.midi)).toEqual([45, 45])
  })

  test('直接換音（無靜音）→ 新音累積 3 幀後觸發', () => {
    const { events } = feed([
      A2(0), A2(20), A2(40),
      D3(60), D3(80), D3(100),
    ])
    expect(events.map((e) => e.midi)).toEqual([45, 50])
  })

  test('事件帶頻率與 cents 偏差', () => {
    const sharp = (t: number): DetectionFrame => ({
      // A2 偏高 20 cents
      freq: 110 * 2 ** (20 / 1200),
      clarity: 0.97,
      timeMs: t,
    })
    const { events } = feed([sharp(0), sharp(20), sharp(40)])
    expect(events[0].midi).toBe(45)
    expect(events[0].cents).toBeCloseTo(20, 1)
  })
})
