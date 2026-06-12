import { useEffect, useRef } from 'react'
import {
  Accidental,
  Formatter,
  Renderer,
  Stave,
  StaveNote,
  TabNote,
  TabStave,
  Voice,
} from 'vexflow'
import type { PatternNote } from '../core/patterns'
import type { FretPosition, Tuning } from '../core/fretboard'
import { toVexKey } from './vexKeys'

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
    const container = containerRef.current
    if (!container) return
    container.innerHTML = ''
    try {
      renderSegment(container, segment, tuning)
    } catch (error) {
      container.textContent = `譜面渲染失敗：${error instanceof Error ? error.message : String(error)}`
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
  container: HTMLDivElement,
  segment: ScoreSegment,
  tuning: Tuning,
) {
  const staveWidth = HEAD_WIDTH + segment.notes.length * NOTE_WIDTH
  const renderer = new Renderer(container, Renderer.Backends.SVG)
  renderer.resize(staveWidth + MARGIN_X * 2, TOTAL_HEIGHT)
  const context = renderer.getContext()

  const stave = new Stave(MARGIN_X, STAVE_Y, staveWidth)
  stave.addClef('bass')
  stave.setText(segment.label, 3 /* top */, { shift_x: 8, justification: 1 })
  stave.setContext(context).draw()

  const tabStave = new TabStave(MARGIN_X, TAB_Y, staveWidth, {
    num_lines: tuning.openMidis.length,
  })
  tabStave.addClef('tab')
  tabStave.setContext(context).draw()

  const staveNotes = segment.notes.map((note) => {
    const staveNote = new StaveNote({
      clef: 'bass',
      keys: [toVexKey(note.name, note.midi)],
      duration: 'q',
    })
    if (note.isApproach) staveNote.setStyle({ fillStyle: '#888' })
    return staveNote
  })
  const voice = new Voice({
    num_beats: segment.notes.length,
    beat_value: 4,
  }).addTickables(staveNotes)
  // 依小節慣例自動補升降記號（重複音不重畫）
  Accidental.applyAccidentals([voice], 'C')

  const tabNotes = segment.positions.map((position, i) => {
    const tabNote = new TabNote({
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
  const tabVoice = new Voice({
    num_beats: segment.notes.length,
    beat_value: 4,
  }).addTickables(tabNotes)

  new Formatter()
    .joinVoices([voice])
    .joinVoices([tabVoice])
    .format([voice, tabVoice], staveWidth - HEAD_WIDTH)

  voice.draw(context, stave)
  tabVoice.draw(context, tabStave)
}
