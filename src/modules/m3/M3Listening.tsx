import { useCallback, useEffect, useRef, useState } from 'react'
import { playChordOnce } from '../../audio/engine'
import { QUALITIES, QUALITY_IDS, type QualityId } from '../../core/qualities'
import { chordLabel } from '../../core/qualities'
import { getAllPracticeLogs, logAttempt } from '../../storage/db'
import { aggregateHeatmap, type HeatmapGrid } from '../../storage/heatmap'
import { buildQuestion, type M3Question } from './questionGen'

interface SessionStats {
  correct: number
  total: number
  totalResponseMs: number
}

/** M3 和弦屬性聽辨：播七和弦（原位）→ 從 9 種屬性作答，與 M1 進度連動出題 */
export function M3Listening() {
  const [grid, setGrid] = useState<HeatmapGrid>({})
  const [question, setQuestion] = useState<M3Question | null>(null)
  const [played, setPlayed] = useState(false)
  const [answered, setAnswered] = useState<QualityId | null>(null)
  const [stats, setStats] = useState<SessionStats>({
    correct: 0,
    total: 0,
    totalResponseMs: 0,
  })
  const firstPlayRef = useRef<number | null>(null)

  useEffect(() => {
    void getAllPracticeLogs().then((logs) => {
      const heatmap = aggregateHeatmap(logs)
      setGrid(heatmap)
      setQuestion(buildQuestion(heatmap, Math.random))
    })
  }, [])

  const nextQuestion = useCallback(() => {
    setQuestion(buildQuestion(grid, Math.random))
    setPlayed(false)
    setAnswered(null)
    firstPlayRef.current = null
  }, [grid])

  async function handlePlay() {
    if (!question) return
    await playChordOnce(question.midis)
    firstPlayRef.current ??= performance.now()
    setPlayed(true)
  }

  async function handleAnswer(answer: QualityId) {
    if (!question || answered !== null) return
    const responseMs = Math.round(
      performance.now() - (firstPlayRef.current ?? performance.now()),
    )
    const correct = answer === question.quality
    setAnswered(answer)
    setStats((prev) => ({
      correct: prev.correct + (correct ? 1 : 0),
      total: prev.total + 1,
      totalResponseMs: prev.totalResponseMs + responseMs,
    }))
    await logAttempt({
      module: 'M3',
      quality: question.quality,
      rootPc: question.rootPc,
      answer,
      correct,
      responseMs,
    })
  }

  const isCorrect = answered !== null && answered === question?.quality

  return (
    <div className="m3">
      <p>
        播放七和弦（原位、中音域），從 9 種屬性中作答。M1
        彈過的屬性會優先出題（耳手同步）。
      </p>

      <div className="transport">
        <button onClick={() => void handlePlay()} disabled={!question}>
          ▶ {played ? '重播和弦' : '播放和弦'}
        </button>
        <button onClick={nextQuestion} disabled={answered === null}>
          下一題 →
        </button>
        <span>
          {stats.total > 0 &&
            `答對 ${stats.correct}/${stats.total}（${Math.round((stats.correct / stats.total) * 100)}%）｜平均 ${(stats.totalResponseMs / stats.total / 1000).toFixed(1)} 秒`}
        </span>
      </div>

      <div className="m3-answers">
        {QUALITY_IDS.map((id) => {
          let className = ''
          if (answered !== null) {
            if (id === question?.quality) className = 'answer-correct'
            else if (id === answered) className = 'answer-wrong'
          }
          return (
            <button
              key={id}
              className={className}
              disabled={!played || answered !== null}
              onClick={() => void handleAnswer(id)}
            >
              {QUALITIES[id].label}
            </button>
          )
        })}
      </div>

      {answered !== null && question && (
        <p className={isCorrect ? 'correct' : 'wrong'}>
          {isCorrect
            ? '✓ 答對！'
            : `✗ 答錯——正解是 ${QUALITIES[question.quality].label}`}
          （題目：{chordLabel(question.rootPc, question.quality)}）
        </p>
      )}
    </div>
  )
}
