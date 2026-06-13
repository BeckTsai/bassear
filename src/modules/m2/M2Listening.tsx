import { useCallback, useEffect, useRef, useState } from 'react'
import { playCadenceThenNote } from '../../audio/engine'
import {
  adaptTier,
  buildM2Question,
  cadenceChords,
  degreesForTier,
  type KeyMode,
  type M2Question,
  type M2Tier,
} from '../../core/m2'
import { ROOT_SPELLINGS, formatNoteName } from '../../core/spelling'
import { isDue, reviewItem, type SrsItem } from '../../core/srs'
import { getSrsMap, logAttempt, putSrsItem } from '../../storage/db'
import { pickWeighted } from '../m3/questionGen'

const TIER_LABELS: Record<M2Tier, string> = {
  1: '第 1 級（1-3-5）',
  2: '第 2 級（全自然音級）',
  3: '第 3 級（半音級數）',
}

/** M2 功能性音階級數聽辨：終止式建立調性 → 播單音 → 答級數 */
export function M2Listening() {
  const [mode, setMode] = useState<KeyMode>('major')
  const [keyPc, setKeyPc] = useState(() => Math.floor(Math.random() * 12))
  const [tier, setTier] = useState<M2Tier>(1)
  const [question, setQuestion] = useState<M2Question | null>(null)
  const [played, setPlayed] = useState(false)
  const [answered, setAnswered] = useState<string | null>(null)
  const [stats, setStats] = useState({ correct: 0, total: 0 })
  const firstPlayRef = useRef<number | null>(null)
  const srsRef = useRef<Map<string, SrsItem>>(new Map())

  // SRS 到期級數加權出題（級數 roll 由加權抽選取代均勻）
  const makeQuestion = useCallback(
    (currentTier: M2Tier, currentMode: KeyMode, currentKey: number) => {
      const degrees = degreesForTier(currentTier, currentMode)
      const now = Date.now()
      const degree = pickWeighted(
        degrees.map((d) => ({
          value: d,
          weight:
            1 +
            (isDue(srsRef.current.get(`M2:${currentMode}:${d.label}`), now)
              ? 5
              : 0),
        })),
        Math.random(),
      )
      // 固定級數後重建 question（buildM2Question 的 rng 第一手指向該級數）
      const index = degrees.indexOf(degree)
      const rolls = [(index + 0.5) / degrees.length, Math.random()]
      return buildM2Question(
        currentKey,
        currentMode,
        currentTier,
        () => rolls.shift() ?? 0,
      )
    },
    [],
  )

  useEffect(() => {
    void getSrsMap().then((map) => {
      srsRef.current = map
      setQuestion(makeQuestion(1, 'major', keyPc))
    })
    // 只在掛載時初始化
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  function resetForNext(
    nextTier: M2Tier = tier,
    nextMode: KeyMode = mode,
    nextKey: number = keyPc,
  ) {
    setQuestion(makeQuestion(nextTier, nextMode, nextKey))
    setPlayed(false)
    setAnswered(null)
    firstPlayRef.current = null
  }

  function changeKey() {
    const next = Math.floor(Math.random() * 12)
    setKeyPc(next)
    setStats({ correct: 0, total: 0 })
    resetForNext(tier, mode, next)
  }

  async function handlePlay() {
    if (!question) return
    await playCadenceThenNote(cadenceChords(keyPc, mode), question.midi)
    firstPlayRef.current ??= performance.now()
    setPlayed(true)
  }

  async function handleAnswer(label: string) {
    if (!question || answered !== null) return
    const correct = label === question.degree.label
    const responseMs = Math.round(
      performance.now() - (firstPlayRef.current ?? performance.now()),
    )
    setAnswered(label)
    const total = stats.total + 1
    const correctCount = stats.correct + (correct ? 1 : 0)
    setStats({ correct: correctCount, total })
    // 自適應難度：>90% 升級、<60% 降級（滿 10 題）
    const nextTier = adaptTier(tier, correctCount, total)
    if (nextTier !== tier) {
      setTier(nextTier)
      setStats({ correct: 0, total: 0 })
    }
    await logAttempt({
      module: 'M2',
      quality: null,
      rootPc: keyPc,
      answer: label,
      expected: question.degree.label,
      correct,
      responseMs,
    })
    const itemKey = `M2:${mode}:${question.degree.label}`
    const item = reviewItem(
      srsRef.current.get(itemKey) ?? null,
      itemKey,
      correct,
      Date.now(),
    )
    srsRef.current.set(itemKey, item)
    await putSrsItem(item)
  }

  const isCorrect = answered !== null && answered === question?.degree.label

  return (
    <div className="m2">
      <p>
        先播 I–IV–V–I 終止式建立調性，再播單音——答它是第幾級。
        正確率 &gt;90% 自動升級、&lt;60% 降級。
      </p>

      <div className="controls">
        <label>
          調性
          <select
            value={mode}
            onChange={(e) => {
              const next = e.target.value as KeyMode
              setMode(next)
              setStats({ correct: 0, total: 0 })
              resetForNext(tier, next, keyPc)
            }}
          >
            <option value="major">大調</option>
            <option value="minor">小調</option>
          </select>
        </label>
        <label>
          難度
          <select
            value={tier}
            onChange={(e) => {
              const next = Number(e.target.value) as M2Tier
              setTier(next)
              setStats({ correct: 0, total: 0 })
              resetForNext(next, mode, keyPc)
            }}
          >
            {([1, 2, 3] as const).map((t) => (
              <option key={t} value={t}>
                {TIER_LABELS[t]}
              </option>
            ))}
          </select>
        </label>
        <span>
          目前調：{formatNoteName(ROOT_SPELLINGS[keyPc])}
          {mode === 'major' ? '大調' : '小調'}
        </span>
        <button onClick={changeKey}>🎲 換調</button>
      </div>

      <div className="transport">
        <button onClick={() => void handlePlay()} disabled={!question}>
          ▶ {played ? '重播' : '播放題目'}
        </button>
        <button onClick={() => resetForNext()} disabled={answered === null}>
          下一題 →
        </button>
        <span>
          {stats.total > 0 &&
            `本級 ${stats.correct}/${stats.total}（${Math.round((stats.correct / stats.total) * 100)}%）`}
        </span>
      </div>

      <div className="m3-answers">
        {degreesForTier(tier, mode).map((degree) => {
          let className = ''
          if (answered !== null) {
            if (degree.label === question?.degree.label)
              className = 'answer-correct'
            else if (degree.label === answered) className = 'answer-wrong'
          }
          return (
            <button
              key={degree.label}
              className={className}
              disabled={!played || answered !== null}
              onClick={() => void handleAnswer(degree.label)}
            >
              {degree.label}
            </button>
          )
        })}
      </div>

      {answered !== null && question && (
        <p className={isCorrect ? 'correct' : 'wrong'}>
          {isCorrect ? '✓ 答對！' : `✗ 答錯——正解是第 ${question.degree.label} 級`}
        </p>
      )}
    </div>
  )
}
