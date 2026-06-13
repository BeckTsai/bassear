import { useEffect, useRef, useState } from 'react'
import { playNoteOnce, type InstrumentId } from '../../audio/engine'
import {
  AP_ANSWER_TIMEOUT_MS,
  checkApPass,
  cooldownUntil,
  nextApQuestion,
  trailingPerfect,
  type ApQuestion,
  type ApRound,
} from '../../core/m5'
import { ROOT_SPELLINGS, formatNoteName } from '../../core/spelling'
import { logAttempt } from '../../storage/db'

type ApMode = 'training' | 'test'

const TIMBRES: InstrumentId[] = ['piano', 'sine', 'triangle']
const ROUNDS_KEY = 'bassear-ap-rounds'

function loadRounds(): ApRound[] {
  try {
    const raw = localStorage.getItem(ROUNDS_KEY)
    const parsed: unknown = raw ? JSON.parse(raw) : []
    return Array.isArray(parsed) ? (parsed as ApRound[]) : []
  } catch {
    return []
  }
}

/** M5 絕對音感訓練（長期實驗性模組；文獻平均需 ~21 小時訓練） */
export function M5Ap() {
  const [mode, setMode] = useState<ApMode>('training')
  const [question, setQuestion] = useState<ApQuestion | null>(null)
  const [questionIndex, setQuestionIndex] = useState(0)
  const [played, setPlayed] = useState(false)
  const [answered, setAnswered] = useState<number | null>(null)
  const [timedOut, setTimedOut] = useState(false)
  const [roundCorrect, setRoundCorrect] = useState(0)
  const [rounds, setRounds] = useState<ApRound[]>(loadRounds)
  const [stats, setStats] = useState({ correct: 0, total: 0 })

  const prevMidiRef = useRef<number | null>(null)
  const timbreRef = useRef(0)
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const playTimeRef = useRef(0)

  useEffect(() => () => clearTimer(), [])

  function clearTimer() {
    if (timerRef.current) clearTimeout(timerRef.current)
    timerRef.current = null
  }

  function newQuestion() {
    clearTimer()
    const next = nextApQuestion(prevMidiRef.current, Math.random)
    prevMidiRef.current = next.midi
    setQuestion(next)
    setPlayed(false)
    setAnswered(null)
    setTimedOut(false)
  }

  function startRound() {
    setQuestionIndex(0)
    setRoundCorrect(0)
    newQuestion()
  }

  async function handlePlay() {
    if (!question) return
    const timbre = TIMBRES[timbreRef.current % TIMBRES.length]
    timbreRef.current++
    await playNoteOnce(question.midi, 1.2, timbre)
    playTimeRef.current = performance.now()
    setPlayed(true)
    // 測驗階段：限時無回饋（PLAN：1.5–2 秒）
    if (mode === 'test') {
      clearTimer()
      timerRef.current = setTimeout(() => {
        setTimedOut(true)
        void recordAnswer(null)
      }, AP_ANSWER_TIMEOUT_MS)
    }
  }

  async function recordAnswer(pc: number | null) {
    if (!question || answered !== null) return
    clearTimer()
    const correct = pc === question.pc
    setAnswered(pc ?? -1)
    setStats((prev) => ({
      correct: prev.correct + (correct ? 1 : 0),
      total: prev.total + 1,
    }))
    await logAttempt({
      module: 'M5',
      quality: null,
      rootPc: question.pc,
      answer: pc === null ? '逾時' : formatNoteName(ROOT_SPELLINGS[pc]),
      expected: formatNoteName(ROOT_SPELLINGS[question.pc]),
      correct,
      responseMs: Math.round(performance.now() - playTimeRef.current),
    })

    if (mode !== 'test') return
    const nextCorrect = roundCorrect + (correct ? 1 : 0)
    setRoundCorrect(nextCorrect)
    if (questionIndex + 1 >= 12) {
      // 一輪結束
      const round: ApRound = { ts: Date.now(), perfect: nextCorrect === 12 }
      const nextRounds = [...rounds, round]
      setRounds(nextRounds)
      localStorage.setItem(ROUNDS_KEY, JSON.stringify(nextRounds))
      setQuestionIndex(12)
    } else {
      setQuestionIndex((i) => i + 1)
      // 測驗模式自動進下一題
      setTimeout(() => {
        newQuestion()
      }, 700)
    }
  }

  const now = Date.now()
  const cooldown = cooldownUntil(rounds, now)
  const passed = checkApPass(rounds)
  const streak = trailingPerfect(rounds)
  const roundDone = mode === 'test' && questionIndex >= 12
  const inCooldown = mode === 'test' && cooldown !== null

  return (
    <div className="m5">
      <p>
        絕對音感訓練（Wong 2025 協議）——長期實驗性模組，文獻平均需約 21
        小時。訓練階段有回饋；測驗階段無回饋、限時 2 秒。
        通關：12 半音連續 4 輪全對，第 3–4 輪間強制 12 小時冷卻。
        與功能性訓練（M2/M3）分開時段練習。
      </p>

      <div className="controls">
        <label>
          階段
          <select
            value={mode}
            onChange={(e) => {
              setMode(e.target.value as ApMode)
              setStats({ correct: 0, total: 0 })
              setQuestion(null)
              setQuestionIndex(0)
            }}
          >
            <option value="training">訓練（有回饋）</option>
            <option value="test">測驗（無回饋・限時）</option>
          </select>
        </label>
        <span>
          連續全對輪數：{streak}/4
          {passed && '——✓ 已通關！'}
        </span>
      </div>

      {inCooldown ? (
        <p className="warning">
          連續 3 輪全對——第 4 輪須等冷卻結束：
          {new Date(cooldown).toLocaleString('zh-TW')}
        </p>
      ) : (
        <div className="transport">
          {question === null || roundDone ? (
            <button onClick={startRound}>
              {mode === 'test' ? '開始一輪（12 題）' : '開始訓練'}
            </button>
          ) : (
            <>
              <button onClick={() => void handlePlay()} disabled={played && mode === 'test'}>
                ▶ {played ? '重播' : '播放音'}
              </button>
              {mode === 'training' && (
                <button onClick={newQuestion} disabled={answered === null}>
                  下一題 →
                </button>
              )}
            </>
          )}
          <span>
            {mode === 'test' && question && !roundDone
              ? `第 ${questionIndex + 1}/12 題`
              : stats.total > 0 &&
                `答對 ${stats.correct}/${stats.total}（${Math.round((stats.correct / stats.total) * 100)}%）`}
          </span>
        </div>
      )}

      {question && !roundDone && !inCooldown && (
        <div className="m3-answers">
          {ROOT_SPELLINGS.map((name, pc) => {
            let className = ''
            if (mode === 'training' && answered !== null) {
              if (pc === question.pc) className = 'answer-correct'
              else if (pc === answered) className = 'answer-wrong'
            }
            return (
              <button
                key={pc}
                className={className}
                disabled={!played || answered !== null}
                onClick={() => void recordAnswer(pc)}
              >
                {formatNoteName(name)}
              </button>
            )
          })}
        </div>
      )}

      {mode === 'training' && answered !== null && question && (
        <p className={answered === question.pc ? 'correct' : 'wrong'}>
          {answered === question.pc
            ? '✓ 答對！'
            : `✗ 正解是 ${formatNoteName(ROOT_SPELLINGS[question.pc])}`}
        </p>
      )}

      {mode === 'test' && timedOut && <p className="wrong">⏱ 逾時，自動算錯（測驗階段不顯示正解）。</p>}

      {roundDone && (
        <p className={roundCorrect === 12 ? 'correct' : 'wrong'}>
          本輪 {roundCorrect}/12{roundCorrect === 12 ? '——全對！' : ''}
          ——按「開始一輪」繼續。
        </p>
      )}
    </div>
  )
}
