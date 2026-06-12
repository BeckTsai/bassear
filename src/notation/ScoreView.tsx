import { useEffect, useRef } from 'react'
import type * as VexType from 'vexflow'
import type { PatternNote } from '../core/patterns'
import type { FretPosition, Tuning } from '../core/fretboard'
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
const HEAD_WIDTH = 90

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

function renderSegment(
  VF: VexModule,
  container: HTMLDivElement,
  segment: ScoreSegment,
  tuning: Tuning,
) {
  const staveWidth = HEAD_WIDTH + segment.notes.length * NOTE_WIDTH
  const totalWidth = staveWidth + MARGIN_X * 2
  const renderer = new VF.Renderer(container, VF.Renderer.Backends.SVG)
  renderer.resize(totalWidth, TOTAL_HEIGHT)
  const context = renderer.getContext()

  const stave = new VF.Stave(MARGIN_X, STAVE_Y, staveWidth)
  stave.addClef('bass')
  stave.setText(segment.label, 3 /* top */, { shift_x: 8, justification: 1 })
  stave.setContext(context).draw()

  const tabStave = new VF.TabStave(MARGIN_X, TAB_Y, staveWidth, {
    num_lines: tuning.openMidis.length,
  })
  tabStave.addClef('tab')
  tabStave.setContext(context).draw()

  const staveNotes = segment.notes.map((note) => {
    const staveNote = new VF.StaveNote({
      clef: 'bass',
      keys: [toVexKey(note.name, note.midi)],
      duration: 'q',
    })
    if (note.isApproach) staveNote.setStyle({ fillStyle: '#888' })
    return staveNote
  })
  const voice = new VF.Voice({
    num_beats: segment.notes.length,
    beat_value: 4,
  }).addTickables(staveNotes)
  // 依小節慣例自動補升降記號（重複音不重畫）
  VF.Accidental.applyAccidentals([voice], 'C')

  const tabNotes = segment.positions.map((position, i) => {
    const tabNote = new VF.TabNote({
      positions: [
        {
          str: tuning.openMidis.length - position.string,
          fret: position.fret,
        },
      ],
      duration: 'q',
    })
    if (segment.notes[i]?.isApproach) tabNote.setStyle({ fillStyle: '#888' })
    return tabNote
  })
  const tabVoice = new VF.Voice({
    num_beats: segment.notes.length,
    beat_value: 4,
  }).addTickables(tabNotes)

  new VF.Formatter()
    .joinVoices([voice])
    .joinVoices([tabVoice])
    .format([voice, tabVoice], staveWidth - HEAD_WIDTH)

  voice.draw(context, stave)
  tabVoice.draw(context, tabStave)

  // viewBox 讓 SVG 可在小螢幕等比縮放（CSS 控制實際寬度）
  const svg = container.querySelector('svg')
  if (svg) {
    svg.setAttribute('viewBox', `0 0 ${totalWidth} ${TOTAL_HEIGHT}`)
    svg.setAttribute('preserveAspectRatio', 'xMinYMin meet')
    svg.style.maxWidth = `${totalWidth}px`
  }
}
