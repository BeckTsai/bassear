import { useEffect, useRef, useState } from 'react'
import { startInput, type InputSession } from '../../audio/input'
import {
  DEFAULT_TRACKER_CONFIG,
  initialTrackerState,
  trackFrame,
  type DetectionFrame,
  type TrackerState,
} from '../../audio/noteTracker'
import {
  accuracy,
  applyPlayedNote,
  createVerifyState,
  type VerifyState,
} from '../../core/verify'
import { midiDisplayName } from '../../core/spelling'

export interface VerifyTarget {
  midi: number
  /** 顯示用：音名＋指位，如 "E2（D弦 2格）" */
  label: string
}

interface PlayVerifyProps {
  targets: VerifyTarget[]
  a4: number
}

/** M1 演奏驗證：逐音比對你彈的音高與順序（共用輸入管線，M4/M6 將重用） */
export function PlayVerify({ targets, a4 }: PlayVerifyProps) {
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [verify, setVerify] = useState<VerifyState>(() =>
    createVerifyState(targets.length),
  )
  const [lastPlayed, setLastPlayed] = useState<number | null>(null)

  const sessionRef = useRef<InputSession | null>(null)
  const trackerRef = useRef<TrackerState>(initialTrackerState)
  const expectedRef = useRef<number[]>(targets.map((t) => t.midi))
  const a4Ref = useRef(a4)
  a4Ref.current = a4

  // 練習內容變更 → 停止並重置
  useEffect(() => {
    expectedRef.current = targets.map((t) => t.midi)
    sessionRef.current?.stop()
    sessionRef.current = null
    setRunning(false)
    setVerify(createVerifyState(targets.length))
    setLastPlayed(null)
  }, [targets])

  useEffect(() => () => sessionRef.current?.stop(), [])

  function handleFrame(frame: DetectionFrame) {
    const { state, event } = trackFrame(trackerRef.current, frame, {
      ...DEFAULT_TRACKER_CONFIG,
      a4: a4Ref.current,
    })
    trackerRef.current = state
    if (!event) return
    setLastPlayed(event.midi)
    setVerify((prev) => applyPlayedNote(prev, expectedRef.current, event.midi))
  }

  async function handleToggle() {
    if (running) {
      sessionRef.current?.stop()
      sessionRef.current = null
      setRunning(false)
      return
    }
    setError('')
    try {
      trackerRef.current = initialTrackerState
      setVerify(createVerifyState(targets.length))
      setLastPlayed(null)
      sessionRef.current = await startInput(handleFrame)
      setRunning(true)
    } catch (err) {
      setError(
        `無法開啟音訊輸入：${err instanceof Error ? err.message : String(err)}`,
      )
    }
  }

  const current = targets[verify.index]
  const hitRate = accuracy(verify)

  return (
    <section className="play-verify">
      <h2>演奏驗證（DI 輸入逐音比對）</h2>
      <div className="transport">
        <button
          onClick={() => void handleToggle()}
          disabled={targets.length === 0}
        >
          {running ? '⏹ 停止驗證' : '🎸 開始驗證'}
        </button>
        <span>
          進度 {verify.index}/{targets.length}
          {hitRate !== null && `｜命中率 ${(hitRate * 100).toFixed(0)}%`}
        </span>
      </div>

      {error && <p className="warning">{error}</p>}

      {running && !verify.done && current && (
        <div className="verify-status">
          <div>
            目標：<strong className="target">{current.label}</strong>
          </div>
          {verify.lastWrongMidi !== null && (
            <div className="wrong">
              ✗ 彈到 {midiDisplayName(verify.lastWrongMidi)}，再試一次
            </div>
          )}
          {verify.lastWrongMidi === null &&
            lastPlayed !== null &&
            verify.index > 0 && (
              <div className="correct">✓ {midiDisplayName(lastPlayed)}</div>
            )}
        </div>
      )}

      {verify.done && targets.length > 0 && (
        <p className="correct">
          ✓ 完成！{targets.length} 音
          {hitRate !== null && `，命中率 ${(hitRate * 100).toFixed(0)}%`}
          （錯 {verify.wrongCount} 次）——按「開始驗證」可重來。
        </p>
      )}
    </section>
  )
}
