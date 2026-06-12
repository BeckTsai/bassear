import { useEffect, useRef, useState } from 'react'
import { startInput, type InputSession } from '../../audio/input'
import {
  DEFAULT_TRACKER_CONFIG,
  initialTrackerState,
  trackFrame,
  type DetectionFrame,
  type NoteEvent,
  type TrackerState,
} from '../../audio/noteTracker'
import { midiDisplayName } from '../../core/spelling'

interface LiveReadout {
  freq: number | null
  clarity: number
}

/**
 * 輸入測試頁（PLAN.md §8 P2 驗收項）：
 * 實測介面＋瀏覽器組合在 B 弦低把位的偵測準度，再決定 P3 的比對策略。
 */
export function InputTest() {
  const [running, setRunning] = useState(false)
  const [error, setError] = useState('')
  const [live, setLive] = useState<LiveReadout>({ freq: null, clarity: 0 })
  const [notes, setNotes] = useState<NoteEvent[]>([])
  const [a4, setA4] = useState(440)

  const sessionRef = useRef<InputSession | null>(null)
  const trackerRef = useRef<TrackerState>(initialTrackerState)
  const a4Ref = useRef(a4)
  a4Ref.current = a4
  // 即時讀數以約 10fps 更新就夠，避免 60fps setState 壓垮渲染
  const lastUiUpdateRef = useRef(0)

  useEffect(() => () => sessionRef.current?.stop(), [])

  function handleFrame(frame: DetectionFrame) {
    const { state, event } = trackFrame(trackerRef.current, frame, {
      ...DEFAULT_TRACKER_CONFIG,
      a4: a4Ref.current,
    })
    trackerRef.current = state
    if (event) {
      setNotes((prev) => [event, ...prev].slice(0, 8))
    }
    if (frame.timeMs - lastUiUpdateRef.current > 100) {
      lastUiUpdateRef.current = frame.timeMs
      setLive({ freq: frame.freq, clarity: frame.clarity })
    }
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
      setNotes([])
      sessionRef.current = await startInput(handleFrame)
      setRunning(true)
    } catch (err) {
      setError(
        `無法開啟音訊輸入：${err instanceof Error ? err.message : String(err)}——請確認瀏覽器已允許麥克風／介面權限。`,
      )
    }
  }

  return (
    <div className="input-test">
      <p>
        接上錄音介面（DI），逐弦彈單音確認偵測準度——特別是 B 弦低把位
        （B0 = 30.87Hz）。每弦空弦與第 1–5 格都試，確認音名與 cents 穩定。
      </p>

      <div className="transport">
        <button onClick={() => void handleToggle()}>
          {running ? '⏹ 停止偵測' : '🎤 開始偵測'}
        </button>
        <label>
          A4 頻率（Hz）
          <input
            type="number"
            min={415}
            max={466}
            step={1}
            value={a4}
            onChange={(e) => {
              const value = Number(e.target.value)
              if (Number.isFinite(value)) setA4(value)
            }}
          />
        </label>
      </div>

      {error && <p className="warning">{error}</p>}

      {running && (
        <div className="readout">
          <div className="readout-main">
            {live.freq ? `${live.freq.toFixed(1)} Hz` : '——'}
          </div>
          <div>
            清晰度：
            <progress value={live.clarity} max={1} />{' '}
            {(live.clarity * 100).toFixed(0)}%
          </div>
        </div>
      )}

      <h3>已確認音符（最新在前）</h3>
      {notes.length === 0 ? (
        <p className="muted">尚未偵測到穩定音符</p>
      ) : (
        <ol className="note-log">
          {notes.map((note) => (
            <li key={note.timeMs}>
              <strong>{midiDisplayName(note.midi)}</strong>{' '}
              {note.freq.toFixed(1)} Hz（
              {note.cents >= 0 ? '+' : ''}
              {note.cents.toFixed(0)} cents）
            </li>
          ))}
        </ol>
      )}
    </div>
  )
}
