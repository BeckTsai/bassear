import { useEffect, useRef, useState } from 'react'
import { playChordOnce } from '../../audio/engine'
import { startInput, type InputSession } from '../../audio/input'
import {
  DEFAULT_TRACKER_CONFIG,
  initialTrackerState,
  trackFrame,
  type DetectionFrame,
  type TrackerState,
} from '../../audio/noteTracker'
import { buildM4Question, checkM4Answer, type M4Question } from '../../core/m4'
import { chordLabel } from '../../core/qualities'
import { midiDisplayName } from '../../core/spelling'
import { logAttempt } from '../../storage/db'

/** M4 Chord Tone 聽奏：播和弦 → 指定彈出某 chord tone → DI 偵測判定（八度不限） */
export function M4PlayTone() {
  const [question, setQuestion] = useState<M4Question>(() =>
    buildM4Question(Math.random),
  )
  const [listening, setListening] = useState(false)
  const [error, setError] = useState('')
  const [played, setPlayed] = useState(false)
  const [result, setResult] = useState<{
    correct: boolean
    playedMidi: number
  } | null>(null)
  const [stats, setStats] = useState({ correct: 0, total: 0 })

  const sessionRef = useRef<InputSession | null>(null)
  const trackerRef = useRef<TrackerState>(initialTrackerState)
  const questionRef = useRef(question)
  questionRef.current = question
  const answeredRef = useRef(false)
  const firstPlayRef = useRef<number | null>(null)

  useEffect(() => () => sessionRef.current?.stop(), [])

  function handleFrame(frame: DetectionFrame) {
    const { state, event } = trackFrame(
      trackerRef.current,
      frame,
      DEFAULT_TRACKER_CONFIG,
    )
    trackerRef.current = state
    if (!event || answeredRef.current) return
    answeredRef.current = true
    const q = questionRef.current
    const correct = checkM4Answer(event.midi, q.targetPc)
    setResult({ correct, playedMidi: event.midi })
    setStats((prev) => ({
      correct: prev.correct + (correct ? 1 : 0),
      total: prev.total + 1,
    }))
    void logAttempt({
      module: 'M4',
      quality: q.quality,
      rootPc: q.rootPc,
      answer: midiDisplayName(event.midi),
      expected: q.degreeLabel,
      correct,
      responseMs: Math.round(
        performance.now() - (firstPlayRef.current ?? performance.now()),
      ),
    })
  }

  async function toggleListening() {
    if (listening) {
      sessionRef.current?.stop()
      sessionRef.current = null
      setListening(false)
      return
    }
    setError('')
    try {
      trackerRef.current = initialTrackerState
      sessionRef.current = await startInput(handleFrame)
      setListening(true)
    } catch (err) {
      setError(
        `無法開啟音訊輸入：${err instanceof Error ? err.message : String(err)}`,
      )
    }
  }

  async function handlePlay() {
    await playChordOnce(question.chordMidis)
    firstPlayRef.current ??= performance.now()
    setPlayed(true)
    answeredRef.current = false
    setResult(null)
  }

  function nextQuestion() {
    setQuestion(buildM4Question(Math.random))
    setPlayed(false)
    setResult(null)
    answeredRef.current = false
    firstPlayRef.current = null
  }

  return (
    <div className="m4">
      <p>
        播放和弦後，照指示在 bass 上彈出指定的 chord tone（任何八度都算對，
        由 DI 訊號偵測判定）。
      </p>

      <div className="transport">
        <button onClick={() => void toggleListening()}>
          {listening ? '⏹ 停止偵測' : '🎤 開啟偵測'}
        </button>
        <button onClick={() => void handlePlay()}>
          ▶ {played ? '重播和弦' : '播放和弦'}
        </button>
        <button onClick={nextQuestion} disabled={result === null}>
          下一題 →
        </button>
        <span>
          {stats.total > 0 &&
            `答對 ${stats.correct}/${stats.total}（${Math.round((stats.correct / stats.total) * 100)}%）`}
        </span>
      </div>

      {error && <p className="warning">{error}</p>}

      {played && (
        <div className="verify-status">
          <div>
            請彈出：<strong className="target">{question.degreeLabel}</strong>
            {!listening && '（先開啟偵測）'}
          </div>
        </div>
      )}

      {result && (
        <p className={result.correct ? 'correct' : 'wrong'}>
          {result.correct
            ? `✓ 正確！${midiDisplayName(result.playedMidi)}`
            : `✗ 彈到 ${midiDisplayName(result.playedMidi)}——目標是 ${chordLabel(question.rootPc, question.quality)} 的 ${question.degreeLabel}`}
        </p>
      )}
    </div>
  )
}
