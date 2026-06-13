import { useEffect, useRef, useState } from 'react'
import {
  playSegments,
  setBpm as setEngineBpm,
  stopPlayback,
} from '../../audio/engine'
import { startInput, type InputSession } from '../../audio/input'
import {
  DEFAULT_TRACKER_CONFIG,
  initialTrackerState,
  trackFrame,
  type DetectionFrame,
  type TrackerState,
} from '../../audio/noteTracker'
import { padVoicing } from '../../audio/voicing'
import { generateBluesLine, type BluesLineBar } from '../../core/blues'
import { TUNING_5 } from '../../core/fretboard'
import { lowestRootMidi } from '../../core/generator'
import { QUALITIES } from '../../core/qualities'
import { ROOT_SPELLINGS, formatNoteName } from '../../core/spelling'
import { logAttempt } from '../../storage/db'
import { FretboardView } from '../m1/FretboardView'

type M6Mode = 'play' | 'quiz'

const DEGREE_OPTIONS = ['R', '3', '5', '7'] as const

function degreeLabel(degree: number): string {
  return degree === 1 ? 'R' : String(degree)
}

/** M6 12 調 Blues Play-Along：跟著彈（即時指板＋命中率）或聽辨模式（停拍問級數） */
export function M6Blues() {
  const [keyPc, setKeyPc] = useState(10) // 書中原調 B♭
  const [bpm, setBpm] = useState(90)
  const [m6Mode, setM6Mode] = useState<M6Mode>('play')
  const [line, setLine] = useState<BluesLineBar[]>([])
  const [currentBar, setCurrentBar] = useState<number | null>(null)
  const [playing, setPlaying] = useState(false)
  const [scoring, setScoring] = useState(false)
  const [hits, setHits] = useState({ hit: 0, total: 0 })
  const [quiz, setQuiz] = useState<{
    bar: BluesLineBar
    noteIndex: number
    answered: string | null
  } | null>(null)
  const [error, setError] = useState('')

  const sessionRef = useRef<InputSession | null>(null)
  const trackerRef = useRef<TrackerState>(initialTrackerState)
  const currentBarRef = useRef<BluesLineBar | null>(null)
  const quizStartRef = useRef(0)

  useEffect(
    () => () => {
      stopPlayback()
      sessionRef.current?.stop()
    },
    [],
  )

  function handleFrame(frame: DetectionFrame) {
    const { state, event } = trackFrame(
      trackerRef.current,
      frame,
      DEFAULT_TRACKER_CONFIG,
    )
    trackerRef.current = state
    if (!event) return
    const bar = currentBarRef.current
    if (!bar) return
    const chordPcs = QUALITIES[bar.quality].intervals.map(
      (interval) => (bar.rootPc + interval) % 12,
    )
    const hit = chordPcs.includes(event.midi % 12)
    setHits((prev) => ({ hit: prev.hit + (hit ? 1 : 0), total: prev.total + 1 }))
  }

  async function toggleScoring() {
    if (scoring) {
      sessionRef.current?.stop()
      sessionRef.current = null
      setScoring(false)
      return
    }
    setError('')
    try {
      trackerRef.current = initialTrackerState
      setHits({ hit: 0, total: 0 })
      sessionRef.current = await startInput(handleFrame)
      setScoring(true)
    } catch (err) {
      setError(
        `無法開啟音訊輸入：${err instanceof Error ? err.message : String(err)}`,
      )
    }
  }

  function barsToSegments(bars: BluesLineBar[], lastBarNotes?: number) {
    return bars.map((bar, i) => ({
      noteMidis: (i === bars.length - 1 && lastBarNotes !== undefined
        ? bar.notes.slice(0, lastBarNotes)
        : bar.notes
      ).map((note) => note.midi),
      chordMidis: padVoicing(
        lowestRootMidi(bar.rootPc) + 12,
        QUALITIES[bar.quality].intervals,
      ),
    }))
  }

  async function handlePlay() {
    if (playing) {
      stopPlayback()
      setPlaying(false)
      setCurrentBar(null)
      return
    }
    setEngineBpm(bpm)
    const newLine = generateBluesLine(keyPc, Math.random)
    setLine(newLine)
    setQuiz(null)
    setPlaying(true)

    if (m6Mode === 'play') {
      await playSegments(barsToSegments(newLine), {
        padEnabled: true,
        onSegment: (i) => {
          setCurrentBar(i)
          currentBarRef.current = newLine[i]
        },
        onDone: () => {
          setPlaying(false)
          setCurrentBar(null)
        },
      })
      return
    }

    // 聽辨模式：隨機停在某小節某拍，問最後一個音是第幾音
    const stopBar = 1 + Math.floor(Math.random() * 11)
    const stopNote = 1 + Math.floor(Math.random() * 3)
    const truncated = newLine.slice(0, stopBar + 1)
    await playSegments(barsToSegments(truncated, stopNote + 1), {
      padEnabled: true,
      onSegment: (i) => {
        setCurrentBar(i)
        currentBarRef.current = newLine[i]
      },
      onDone: () => {
        setPlaying(false)
        quizStartRef.current = performance.now()
        setQuiz({
          bar: newLine[stopBar],
          noteIndex: stopNote,
          answered: null,
        })
      },
    })
  }

  async function handleQuizAnswer(label: string) {
    if (!quiz || quiz.answered !== null) return
    const expected = degreeLabel(quiz.bar.notes[quiz.noteIndex].degree)
    const correct = label === expected
    setQuiz({ ...quiz, answered: label })
    await logAttempt({
      module: 'M6',
      quality: quiz.bar.quality,
      rootPc: quiz.bar.rootPc,
      answer: label,
      expected,
      correct,
      responseMs: Math.round(performance.now() - quizStartRef.current),
    })
  }

  const displayBar =
    currentBar !== null ? line[currentBar] : (quiz?.bar ?? null)
  const expectedLabel = quiz
    ? degreeLabel(quiz.bar.notes[quiz.noteIndex].degree)
    : null

  return (
    <div className="m6">
      <div className="controls">
        <label>
          調
          <select
            value={keyPc}
            onChange={(e) => setKeyPc(Number(e.target.value))}
          >
            {ROOT_SPELLINGS.map((name, pc) => (
              <option key={pc} value={pc}>
                {formatNoteName(name)} blues
              </option>
            ))}
          </select>
        </label>
        <label>
          BPM {bpm}
          <input
            type="range"
            min={60}
            max={160}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
          />
        </label>
        <label>
          模式
          <select
            value={m6Mode}
            onChange={(e) => setM6Mode(e.target.value as M6Mode)}
          >
            <option value="play">跟著彈（即時指板）</option>
            <option value="quiz">聽辨（停拍問級數）</option>
          </select>
        </label>
      </div>

      <div className="transport">
        <button onClick={() => void handlePlay()}>
          {playing ? '⏹ 停止' : '▶ 播放 12 小節'}
        </button>
        {m6Mode === 'play' && (
          <>
            <button onClick={() => void toggleScoring()}>
              {scoring ? '⏹ 停止評分' : '🎸 即時評分'}
            </button>
            {hits.total > 0 && (
              <span>
                chord tone 命中 {hits.hit}/{hits.total}（
                {Math.round((hits.hit / hits.total) * 100)}%）
              </span>
            )}
          </>
        )}
      </div>

      {error && <p className="warning">{error}</p>}

      <div className="bars-grid">
        {(line.length > 0
          ? line
          : generateBluesLine(keyPc, () => 0.5)
        ).map((bar, i) => (
          <div
            key={i}
            className={i === currentBar ? 'bar-cell active' : 'bar-cell'}
          >
            <div className="roman">{bar.roman}</div>
            <div>{bar.label}</div>
          </div>
        ))}
      </div>

      {displayBar && (
        <FretboardView
          rootPc={displayBar.rootPc}
          qualityId={displayBar.quality}
          tuning={TUNING_5}
        />
      )}

      {quiz && (
        <div className="m6-quiz">
          <p>
            剛才 bass 線最後一個音，是 {quiz.bar.label} 的第幾音？
          </p>
          <div className="m3-answers">
            {DEGREE_OPTIONS.map((label) => {
              let className = ''
              if (quiz.answered !== null) {
                if (label === expectedLabel) className = 'answer-correct'
                else if (label === quiz.answered) className = 'answer-wrong'
              }
              return (
                <button
                  key={label}
                  className={className}
                  disabled={quiz.answered !== null}
                  onClick={() => void handleQuizAnswer(label)}
                >
                  {label}
                </button>
              )
            })}
          </div>
          {quiz.answered !== null && (
            <p className={quiz.answered === expectedLabel ? 'correct' : 'wrong'}>
              {quiz.answered === expectedLabel
                ? '✓ 答對！'
                : `✗ 正解是 ${expectedLabel}`}
              ——再按「播放 12 小節」出下一題。
            </p>
          )}
        </div>
      )}
    </div>
  )
}
