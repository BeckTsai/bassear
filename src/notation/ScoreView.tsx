import { memo, useEffect, useRef } from 'react'
import type * as VexType from 'vexflow'
import type { PatternNote } from '../core/patterns'
import {
  openStringAlternative,
  type FretPosition,
  type Tuning,
} from '../core/fretboard'
import { toVexKey } from './vexKeys'

type VexModule = typeof VexType

export interface ScoreSegment {
  /** 段落標題（和弦名），如 "B♭m7♭5" */
  label: string
  notes: PatternNote[]
  positions: FretPosition[]
}

interface ScoreViewProps {
  segments: ScoreSegment[]
  tuning: Tuning
  /** 播放中的段落索引（高亮） */
  currentIndex?: number
}

/** 高音＋低音雙譜號 + TAB 三行渲染，每段獨立一張 SVG */
export function ScoreView({ segments, tuning, currentIndex }: ScoreViewProps) {
  return (
    <div className="score-list" aria-label="練習譜面">
      {segments.map((segment, index) => (
        <SegmentScore
          key={`${segment.label}-${index}`}
          segment={segment}
          tuning={tuning}
          active={index === currentIndex}
        />
      ))}
    </div>
  )
}

const MARGIN_X = 10
const TREBLE_Y = 30
const STAVE_Y = 115
const TAB_Y = 210
const TOTAL_HEIGHT = 360
const NOTE_WIDTH = 44
/** 首小節額外寬度（譜號＋4/4 拍號） */
const HEAD_WIDTH = 120
/** 非首小節的左側留白 */
const MEASURE_PAD = 24
/** 書中慣例：4/4 拍，每小節 4 個四分音符 chord tone */
const MEASURE_BEATS = 4
/** MIDI >= TREBLE_SPLIT 的音符移至高音譜號（中央 C = 60） */
const TREBLE_SPLIT = 59

// VexFlow 動態載入（首屏不打包，與主 bundle 分離）
let vexPromise: Promise<VexModule> | null = null
function loadVex(): Promise<VexModule> {
  vexPromise ??= import('vexflow')
  return vexPromise
}

/**
 * 單段譜面。以 memo 包裹：播放時 currentIndex 變動會讓 ScoreView 重渲染，
 * 但僅「離開／進入高亮」兩段的 active 真的改變，其餘段落因 props 不變被跳過。
 * segment 與 tuning 在 parent（M1Practice）皆為穩定參考（useMemo／模組常數），
 * 故預設淺比較即可正確生效。
 */
const SegmentScore = memo(function SegmentScore({
  segment,
  tuning,
  active,
}: {
  segment: ScoreSegment
  tuning: Tuning
  active: boolean
}) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    let cancelled = false
    void loadVex()
      .then((VF) => {
        const container = containerRef.current
        if (cancelled || !container) return
        container.innerHTML = ''
        renderSegment(VF, container, segment, tuning)
      })
      .catch((error: unknown) => {
        const container = containerRef.current
        if (cancelled || !container) return
        container.textContent = `譜面渲染失敗：${error instanceof Error ? error.message : String(error)}`
      })
    return () => {
      cancelled = true
    }
  }, [segment, tuning])

  return (
    <div
      ref={containerRef}
      className={active ? 'score-segment active' : 'score-segment'}
    />
  )
})

interface Measure {
  notes: PatternNote[]
  positions: FretPosition[]
}

/** 依書中慣例切成每小節 4 拍 */
function splitMeasures(segment: ScoreSegment): Measure[] {
  return Array.from(
    { length: Math.ceil(segment.notes.length / MEASURE_BEATS) },
    (_, i) => ({
      notes: segment.notes.slice(i * MEASURE_BEATS, (i + 1) * MEASURE_BEATS),
      positions: segment.positions.slice(
        i * MEASURE_BEATS,
        (i + 1) * MEASURE_BEATS,
      ),
    }),
  )
}

function renderSegment(
  VF: VexModule,
  container: HTMLDivElement,
  segment: ScoreSegment,
  tuning: Tuning,
) {
  const measures = splitMeasures(segment)
  const widths = measures.map(
    (_, i) => (i === 0 ? HEAD_WIDTH : MEASURE_PAD) + MEASURE_BEATS * NOTE_WIDTH,
  )
  const totalWidth = widths.reduce((sum, w) => sum + w, MARGIN_X * 2)

  const renderer = new VF.Renderer(container, VF.Renderer.Backends.SVG)
  renderer.resize(totalWidth, TOTAL_HEIGHT)
  const context = renderer.getContext()

  let x = MARGIN_X
  for (const [index, measure] of measures.entries()) {
    const width = widths[index]
    const isFirst = index === 0
    const isLast = index === measures.length - 1

    const trebleStave = new VF.Stave(x, TREBLE_Y, width)
    const stave = new VF.Stave(x, STAVE_Y, width)
    const tabStave = new VF.TabStave(x, TAB_Y, width, {
      num_lines: tuning.openMidis.length,
    })

    if (isFirst) {
      trebleStave.addClef('treble').addTimeSignature('4/4')
      trebleStave.setText(segment.label, 3 /* ABOVE */, {
        shift_x: 8,
        justification: 1,
      })
      stave.addClef('bass').addTimeSignature('4/4')
      tabStave.addClef('tab')
    }
    if (isLast) {
      trebleStave.setEndBarType(VF.Barline.type.END)
      stave.setEndBarType(VF.Barline.type.END)
      tabStave.setEndBarType(VF.Barline.type.END)
    }

    trebleStave.setContext(context).draw()
    stave.setContext(context).draw()
    tabStave.setContext(context).draw()

    // 大譜表連接線：大括弧（首小節）+ 每小節左側縱線
    if (isFirst) {
      new VF.StaveConnector(trebleStave, stave)
        .setType(VF.StaveConnector.type.BRACE)
        .setContext(context)
        .draw()
    }
    new VF.StaveConnector(trebleStave, stave)
      .setType(VF.StaveConnector.type.SINGLE_LEFT)
      .setContext(context)
      .draw()

    // 依音高分配音符至高音／低音譜號；TAB 全部留用
    type StaveNoteType = InstanceType<VexModule['StaveNote']>
    type GhostNoteType = InstanceType<VexModule['GhostNote']>
    type TabNoteType = InstanceType<VexModule['TabNote']>
    type AnyNote = StaveNoteType | GhostNoteType

    const trebleNotes: AnyNote[] = []
    const staveNotes: AnyNote[] = []
    const tabNotes: (TabNoteType | GhostNoteType)[] = []

    for (const [i, note] of measure.notes.entries()) {
      // TAB：每個音符都加
      const position = measure.positions[i]
      const alternative = openStringAlternative(position, tuning)
      const tabPositions = [position, ...(alternative ? [alternative] : [])]
      const tabNote = new VF.TabNote({
        positions: tabPositions.map((pos) => ({
          str: tuning.openMidis.length - pos.string,
          fret: pos.fret,
        })),
        duration: 'q',
      })
      if (note.isApproach) tabNote.setStyle({ fillStyle: '#888' })
      tabNotes.push(tabNote)

      // 高音 vs 低音分配
      const inTreble = note.midi > TREBLE_SPLIT
      const clef = inTreble ? 'treble' : 'bass'
      const sn = new VF.StaveNote({
        clef,
        keys: [toVexKey(note.name, note.midi)],
        duration: 'q',
      })
      if (note.isApproach) sn.setStyle({ fillStyle: '#888' })

      if (inTreble) {
        trebleNotes.push(sn)
        staveNotes.push(new VF.GhostNote('q'))
      } else {
        trebleNotes.push(new VF.GhostNote('q'))
        staveNotes.push(sn)
      }
    }

    // 不足 4 拍補休止符（低音線）/ GhostNote（高音線、TAB）
    while (staveNotes.length < MEASURE_BEATS) {
      trebleNotes.push(new VF.GhostNote('q'))
      const rest = new VF.StaveNote({
        clef: 'bass',
        keys: ['d/3'],
        duration: 'qr',
      })
      rest.setStyle({ fillStyle: '#aaa' })
      staveNotes.push(rest)
      tabNotes.push(new VF.GhostNote('q'))
    }

    const trebleVoice = new VF.Voice({
      num_beats: MEASURE_BEATS,
      beat_value: 4,
    }).addTickables(trebleNotes)

    const voice = new VF.Voice({
      num_beats: MEASURE_BEATS,
      beat_value: 4,
    }).addTickables(staveNotes)

    // 升降記號依小節慣例（每小節重置）
    VF.Accidental.applyAccidentals([trebleVoice, voice], 'C')

    const tabVoice = new VF.Voice({
      num_beats: MEASURE_BEATS,
      beat_value: 4,
    }).addTickables(tabNotes)

    const noteAreaStart = Math.max(
      trebleStave.getNoteStartX() - x,
      stave.getNoteStartX() - x,
      tabStave.getNoteStartX() - x,
    )
    new VF.Formatter()
      .joinVoices([trebleVoice])
      .joinVoices([voice])
      .joinVoices([tabVoice])
      .format([trebleVoice, voice, tabVoice], width - noteAreaStart - 12)

    trebleVoice.draw(context, trebleStave)
    voice.draw(context, stave)
    tabVoice.draw(context, tabStave)
    x += width
  }

  // viewBox 讓 SVG 可在小螢幕等比縮放
  const svg = container.querySelector('svg')
  if (svg) {
    svg.setAttribute('viewBox', `0 0 ${totalWidth} ${TOTAL_HEIGHT}`)
    svg.setAttribute('preserveAspectRatio', 'xMinYMin meet')
    svg.style.maxWidth = `${totalWidth}px`
  }
}
