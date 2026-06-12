import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import {
  ensureAudioStarted,
  isMetronomeRunning,
  playSegments,
  setBpm as setEngineBpm,
  startMetronome,
  stopMetronome,
  stopPlayback,
} from '../../audio/engine'
import { padVoicing } from '../../audio/voicing'
import { QUALITIES, QUALITY_IDS, type QualityId } from '../../core/qualities'
import type { Progression } from '../../core/generator'
import { generateSolvedSegments } from '../../core/solve'
import { TUNING_4, TUNING_5 } from '../../core/fretboard'
import { PATTERNS, getPattern, type PatternNote } from '../../core/patterns'
import { ROOT_SPELLINGS, formatNoteName, toPractical } from '../../core/spelling'
import { ScoreView, type ScoreSegment } from '../../notation/ScoreView'
import {
  exportJson,
  getAllPracticeLogs,
  importJson,
  logPractice,
} from '../../storage/db'
import { aggregateHeatmap, type HeatmapGrid } from '../../storage/heatmap'
import { ProgressMatrix } from './ProgressMatrix'

const PATTERN_GROUPS = [
  { label: '相鄰排列', kind: 'adjacent' },
  { label: '交替排列', kind: 'alternating' },
  { label: '其他', kind: 'twoOctave' },
] as const

interface SolvedSegment extends ScoreSegment {
  rootPc: number
  noteMidis: number[]
  chordMidis: number[]
}

export function M1Practice() {
  const [quality, setQuality] = useState<QualityId>('maj7')
  const [rootPc, setRootPc] = useState(0)
  const [patternId, setPatternId] = useState('adj-asc-R')
  const [progression, setProgression] = useState<Progression>('single')
  const [lowFret, setLowFret] = useState(0)
  const [span, setSpan] = useState(5)
  const [strings, setStrings] = useState<5 | 4>(5)
  const [practicalSpelling, setPracticalSpelling] = useState(false)
  const [retrograde, setRetrograde] = useState(true)
  const importInputRef = useRef<HTMLInputElement>(null)
  const [bpm, setBpm] = useState(80)
  const [padEnabled, setPadEnabled] = useState(true)
  const [metronomeOn, setMetronomeOn] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [currentIndex, setCurrentIndex] = useState<number | undefined>()
  const [grid, setGrid] = useState<HeatmapGrid>({})
  const [message, setMessage] = useState('')

  const tuning = strings === 5 ? TUNING_5 : TUNING_4
  const patternKind = getPattern(patternId).kind
  const isTwoOctave = patternKind === 'twoOctave'
  const isAlternating = patternKind === 'alternating'
  // 雙八度跑句橫跨 0–17 格，固定全指板窗
  const window = useMemo(
    () => (isTwoOctave ? { lowFret: 0, span: 18 } : { lowFret, span }),
    [isTwoOctave, lowFret, span],
  )

  const refreshHeatmap = useCallback(async () => {
    const logs = await getAllPracticeLogs()
    setGrid(aggregateHeatmap(logs))
  }, [])

  useEffect(() => {
    void refreshHeatmap()
  }, [refreshHeatmap])

  const { solved, unsolvable } = useMemo(() => {
    const result = generateSolvedSegments(
      {
        id: 'm1',
        module: 'M1',
        quality,
        rootPc,
        patternId,
        progression,
        positionWindow: window,
        retrograde,
      },
      tuning,
    )
    const display: SolvedSegment[] = result.solved.map((segment) => ({
      label: segment.label,
      rootPc: segment.rootPc,
      positions: segment.positions,
      notes: practicalSpelling
        ? segment.notes.map(
            (note): PatternNote => ({ ...note, name: toPractical(note.name) }),
          )
        : segment.notes,
      noteMidis: segment.notes.map((note) => note.midi),
      chordMidis: padVoicing(segment.rootMidi, QUALITIES[quality].intervals),
    }))
    return { solved: display, unsolvable: result.unsolvable }
  }, [quality, rootPc, patternId, progression, window, tuning, practicalSpelling, retrograde])

  useEffect(() => {
    setEngineBpm(bpm)
  }, [bpm])

  // 切換練習內容時停止播放，避免高亮殘留
  useEffect(() => {
    stopPlayback()
    setPlaying(false)
    setCurrentIndex(undefined)
  }, [solved])

  async function handleToggleMetronome() {
    await ensureAudioStarted()
    if (isMetronomeRunning()) {
      stopMetronome()
      setMetronomeOn(false)
    } else {
      setEngineBpm(bpm)
      await startMetronome()
      setMetronomeOn(true)
    }
  }

  async function handlePlay() {
    if (playing) {
      stopPlayback()
      setPlaying(false)
      setCurrentIndex(undefined)
      return
    }
    await ensureAudioStarted()
    setEngineBpm(bpm)
    setPlaying(true)
    await playSegments(
      solved.map((segment) => ({
        noteMidis: segment.noteMidis,
        chordMidis: segment.chordMidis,
      })),
      {
        padEnabled,
        onSegment: setCurrentIndex,
        onDone: () => {
          setPlaying(false)
          setCurrentIndex(undefined)
        },
      },
    )
  }

  async function handleImportFile(file: File) {
    try {
      const count = await importJson(file)
      await refreshHeatmap()
      setMessage(`已匯入 ${count} 筆紀錄 ✓`)
    } catch (error) {
      setMessage(
        `匯入失敗：${error instanceof Error ? error.message : String(error)}`,
      )
    }
    setTimeout(() => setMessage(''), 5000)
  }

  async function handleLogPractice() {
    await logPractice(
      solved.map((segment) => ({
        module: 'M1',
        quality,
        rootPc: segment.rootPc,
        patternId,
        progression,
      })),
    )
    await refreshHeatmap()
    setMessage(`已記錄 ${solved.length} 個組合 ✓`)
    setTimeout(() => setMessage(''), 3000)
  }

  return (
    <div className="m1">
      <section className="controls">
        <label>
          和弦屬性
          <select
            value={quality}
            onChange={(e) => setQuality(e.target.value as QualityId)}
          >
            {QUALITY_IDS.map((id) => (
              <option key={id} value={id}>
                {QUALITIES[id].label}
              </option>
            ))}
          </select>
        </label>

        <label>
          {progression === 'single' ? '根音' : '根音（五度圈起點）'}
          <select
            value={rootPc}
            onChange={(e) => setRootPc(Number(e.target.value))}
          >
            {ROOT_SPELLINGS.map((name, pc) => (
              <option key={pc} value={pc}>
                {formatNoteName(name)}
              </option>
            ))}
          </select>
        </label>

        <label>
          排列
          <select
            value={patternId}
            onChange={(e) => setPatternId(e.target.value)}
          >
            {PATTERN_GROUPS.map((group) => (
              <optgroup key={group.kind} label={group.label}>
                {PATTERNS.filter((p) =>
                  group.kind === 'twoOctave'
                    ? p.kind === 'twoOctave' || p.kind === 'approach'
                    : p.kind === group.kind,
                ).map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>

        <label>
          行進
          <select
            value={progression}
            onChange={(e) => setProgression(e.target.value as Progression)}
          >
            <option value="single">單一和弦</option>
            <option value="cycle-asc">五度圈上行（C→F→B♭…）</option>
            <option value="cycle-desc">五度圈下行（C→G→D…）</option>
          </select>
        </label>

        <label>
          把位（起始格）
          <select
            value={lowFret}
            onChange={(e) => setLowFret(Number(e.target.value))}
            disabled={isTwoOctave}
          >
            {Array.from({ length: 13 }, (_, fret) => (
              <option key={fret} value={fret}>
                第 {fret}–{fret + span - 1} 格
              </option>
            ))}
          </select>
        </label>

        <label>
          窗寬
          <select
            value={span}
            onChange={(e) => setSpan(Number(e.target.value))}
            disabled={isTwoOctave}
          >
            <option value={4}>4 格</option>
            <option value={5}>5 格</option>
            <option value={6}>6 格</option>
          </select>
        </label>

        <label>
          弦數
          <select
            value={strings}
            onChange={(e) => setStrings(Number(e.target.value) as 5 | 4)}
          >
            <option value={5}>5 弦（BEADG）</option>
            <option value={4}>4 弦（EADG）</option>
          </select>
        </label>

        <label className="checkbox">
          <input
            type="checkbox"
            checked={practicalSpelling}
            onChange={(e) => setPracticalSpelling(e.target.checked)}
          />
          實用拼法（重升重降改寫為等音）
        </label>

        <label className="checkbox" title="交替排列含後半句反向（書中規格）">
          <input
            type="checkbox"
            checked={retrograde}
            onChange={(e) => setRetrograde(e.target.checked)}
            disabled={!isAlternating}
          />
          往返句（去而復返）
        </label>
      </section>

      <section className="transport">
        <label>
          BPM {bpm}
          <input
            type="range"
            min={40}
            max={200}
            value={bpm}
            onChange={(e) => setBpm(Number(e.target.value))}
          />
        </label>
        <button onClick={() => void handleToggleMetronome()}>
          {metronomeOn ? '⏹ 停止節拍器' : '🥁 節拍器'}
        </button>
        <button
          onClick={() => void handlePlay()}
          disabled={solved.length === 0}
        >
          {playing ? '⏹ 停止播放' : '▶ 播放練習'}
        </button>
        <label className="checkbox">
          <input
            type="checkbox"
            checked={padEnabled}
            onChange={(e) => setPadEnabled(e.target.checked)}
          />
          和弦 pad 伴奏
        </label>
        <button
          onClick={() => void handleLogPractice()}
          disabled={solved.length === 0}
        >
          ✓ 記錄完成
        </button>
        {message && <span className="message">{message}</span>}
      </section>

      {unsolvable.length > 0 && (
        <p className="warning">
          以下段落在第 {window.lowFret}–{window.lowFret + window.span - 1}{' '}
          格把位窗內無法運指，已略過：{unsolvable.join('、')}
          ——請換把位或弦數。
        </p>
      )}

      <ScoreView segments={solved} tuning={tuning} currentIndex={currentIndex} />

      <section className="progress">
        <h2>進度矩陣（12 調 × 9 屬性）</h2>
        <ProgressMatrix grid={grid} />
        <div className="data-actions">
          <button onClick={() => void exportJson()}>匯出 JSON</button>
          <button onClick={() => importInputRef.current?.click()}>
            匯入 JSON
          </button>
          <input
            ref={importInputRef}
            type="file"
            accept="application/json,.json"
            hidden
            onChange={(e) => {
              const file = e.target.files?.[0]
              if (file) void handleImportFile(file)
              e.target.value = ''
            }}
          />
        </div>
      </section>
    </div>
  )
}
