import { useEffect, useState } from 'react'
import { isDue } from '../../core/srs'
import {
  getAllAttempts,
  getAllPracticeLogs,
  getSrsMap,
  type AttemptEntry,
} from '../../storage/db'

interface ModuleStats {
  total: number
  today: number
  correct: number
}

const MODULE_LABELS: Record<string, string> = {
  M2: 'M2 級數聽辨',
  M3: 'M3 屬性聽辨',
  M4: 'M4 聽奏',
  M5: 'M5 絕對音感',
  M6: 'M6 Blues',
}

/** PLAN.md §7 的每日練習流程建議 */
const DAILY_ROUTINE = [
  '熱身 3 分：M3 和弦屬性快答（短時高頻）',
  '核心 10 分：M1 視奏（當週調性＋屬性，沿五度圈推進）',
  '耳朵 5 分：M2 級數聽辨（與 M1 同調）',
  '整合 5 分：M4 聽奏或 M6 blues play-along 擇一',
  '選修：M5 絕對音感（獨立時段，避免與功能性訓練同 session）',
]

export function Dashboard() {
  const [stats, setStats] = useState<Record<string, ModuleStats>>({})
  const [m1Combos, setM1Combos] = useState(0)
  const [dueCount, setDueCount] = useState(0)

  useEffect(() => {
    void Promise.all([
      getAllAttempts(),
      getAllPracticeLogs(),
      getSrsMap(),
    ]).then(([attempts, logs, srsMap]) => {
      const startOfDay = new Date().setHours(0, 0, 0, 0)
      const byModule: Record<string, ModuleStats> = {}
      for (const attempt of attempts as AttemptEntry[]) {
        const entry = (byModule[attempt.module] ??= {
          total: 0,
          today: 0,
          correct: 0,
        })
        entry.total++
        if (attempt.ts >= startOfDay) entry.today++
        if (attempt.correct) entry.correct++
      }
      setStats(byModule)
      setM1Combos(
        new Set(logs.map((log) => `${log.quality}:${log.rootPc}`)).size,
      )
      const now = Date.now()
      setDueCount(
        [...srsMap.values()].filter((item) => isDue(item, now)).length,
      )
    })
  }, [])

  return (
    <div className="dashboard">
      <section className="dash-cards">
        <div className="dash-card">
          <h3>M1 進度矩陣</h3>
          <div className="dash-big">{m1Combos}/108</div>
          <div className="muted">已練組合（12 調 × 9 屬性）</div>
        </div>
        <div className="dash-card">
          <h3>SRS 待複習</h3>
          <div className="dash-big">{dueCount}</div>
          <div className="muted">到期項目（答錯會更快回來）</div>
        </div>
        {Object.entries(MODULE_LABELS).map(([module, label]) => {
          const s = stats[module]
          return (
            <div className="dash-card" key={module}>
              <h3>{label}</h3>
              <div className="dash-big">
                {s ? `${Math.round((s.correct / s.total) * 100)}%` : '—'}
              </div>
              <div className="muted">
                {s ? `共 ${s.total} 題｜今日 ${s.today}` : '尚未開始'}
              </div>
            </div>
          )
        })}
      </section>

      <section>
        <h2>建議每日流程（約 25 分鐘）</h2>
        <ol>
          {DAILY_ROUTINE.map((step) => (
            <li key={step}>{step}</li>
          ))}
        </ol>
      </section>
    </div>
  )
}
