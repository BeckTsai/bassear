import { useEffect, useRef } from 'react'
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

/** 低音譜號五線譜＋TAB 雙行渲染，每段獨立一張 SVG */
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
const STAVE_Y = 28
const TAB_Y = 122
const TOTAL_HEIGHT = 256
const NOTE_WIDTH = 44
/** 首小節額外寬度（低音譜號＋4/4 拍號） */
const HEAD_WIDTH = 110
/** 非首小節的左側留白 */
const MEASURE_PAD = 24
/** 書中慣例：4/4 拍，每小節 4 個四分音符 chord tone */
const MEASURE_BEATS = 4

// VexFlow 動態載入（首屏不打包，與主 bundle 分離）
let vexPromise: Promise<VexModule> | null = null
function loadVex(): Promise<VexModule> {
  vexPromise ??= import('vexflow')
  return vexPromise
}

function SegmentScore({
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
}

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

    const stave = new VF.Stave(x, STAVE_Y, width)
    const tabStave = new VF.TabStave(x, TAB_Y, width, {
      num_lines: tuning.openMidis.length,
    })
    if (isFirst) {
      stave.addClef('bass').addTimeSignature('4/4')
      stave.setText(segment.label, 3 /* top */, {
        shift_x: 8,
        justification: 1,
      })
      tabStave.addClef('tab')
    }
    if (isLast) {
      stave.setEndBarType(VF.Barline.type.END)
      tabStave.setEndBarType(VF.Barline.type.END)
    }
    stave.setContext(context).draw()
    tabStave.setContext(context).draw()

    const staveNotes: InstanceType<VexModule['StaveNote']>[] =
      measure.notes.map((note) => {
        const staveNote = new VF.StaveNote({
          clef: 'bass',
          keys: [toVexKey(note.name, note.midi)],
          duration: 'q',
        })
        if (note.isApproach) staveNote.setStyle({ fillStyle: '#888' })
        return staveNote
      })
    const tabNotes: InstanceType<VexModule['TabNote'] | VexModule['GhostNote']>[] =
      measure.positions.map((position, i) => {
        // 空弦音同步顯示低一條弦的同音替代位置
        const alternative = openStringAlternative(position, tuning)
        const tabPositions = [position, ...(alternative ? [alternative] : [])]
        const tabNote = new VF.TabNote({
          positions: tabPositions.map((pos) => ({
            str: tuning.openMidis.length - pos.string,
            fret: pos.fret,
          })),
          duration: 'q',
        })
        if (measure.notes[i]?.isApproach) tabNote.setStyle({ fillStyle: '#888' })
        return tabNote
      })
    // 不足 4 拍的小節（如雙八度第 3 小節）補休止符；TAB 用隱形音符佔位
    while (staveNotes.length < MEASURE_BEATS) {
      const rest = new VF.StaveNote({
        clef: 'bass',
        keys: ['d/3'],
        duration: 'qr',
      })
      rest.setStyle({ fillStyle: '#aaa' })
      staveNotes.push(rest)
      tabNotes.push(new VF.GhostNote('q'))
    }

    const voice = new VF.Voice({
      num_beats: MEASURE_BEATS,
      beat_value: 4,
    }).addTickables(staveNotes)
    // 升降記號依小節慣例（每小節重置，重複音不重畫）
    VF.Accidental.applyAccidentals([voice], 'C')

    const tabVoice = new VF.Voice({
      num_beats: MEASURE_BEATS,
      beat_value: 4,
    }).addTickables(tabNotes)

    const noteAreaStart = Math.max(
      stave.getNoteStartX() - x,
      tabStave.getNoteStartX() - x,
    )
    new VF.Formatter()
      .joinVoices([voice])
      .joinVoices([tabVoice])
      .format([voice, tabVoice], width - noteAreaStart - 12)

    voice.draw(context, stave)
    tabVoice.draw(context, tabStave)
    x += width
  }

  // viewBox 讓 SVG 可在小螢幕等比縮放（CSS 控制實際寬度）
  const svg = container.querySelector('svg')
  if (svg) {
    svg.setAttribute('viewBox', `0 0 ${totalWidth} ${TOTAL_HEIGHT}`)
    svg.setAttribute('preserveAspectRatio', 'xMinYMin meet')
    svg.style.maxWidth = `${totalWidth}px`
  }
}
