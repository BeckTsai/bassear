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
}

const MARGIN_X = 10
const STAVE_Y_OFFSET = 24
const TAB_Y_OFFSET = 118
const ROW_HEIGHT = 264
const NOTE_WIDTH = 44
const HEAD_WIDTH = 90

/** 低音譜號五線譜＋TAB 雙行渲染（每段一列） */
export function ScoreView({ segments, tuning }: ScoreViewProps) {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    container.innerHTML = ''
    if (segments.length === 0) return

    try {
      renderSegments(container, segments, tuning)
    } catch (error) {
      container.textContent = `譜面渲染失敗：${error instanceof Error ? error.message : String(error)}`
    }
  }, [segments, tuning])

  return <div ref={containerRef} aria-label="練習譜面" />
}

function renderSegments(
  container: HTMLDivElement,
  segments: ScoreSegment[],
  tuning: Tuning,
) {
  const maxNotes = Math.max(...segments.map((seg) => seg.notes.length))
  const staveWidth = HEAD_WIDTH + maxNotes * NOTE_WIDTH
  const width = staveWidth + MARGIN_X * 2

  const renderer = new Renderer(container, Renderer.Backends.SVG)
  renderer.resize(width, segments.length * ROW_HEIGHT + 10)
  const context = renderer.getContext()

  segments.forEach((segment, index) => {
    const y = index * ROW_HEIGHT

    const stave = new Stave(MARGIN_X, y + STAVE_Y_OFFSET, staveWidth)
    stave.addClef('bass')
    stave.setText(segment.label, 3 /* top */, { shift_x: 8, justification: 1 })
    stave.setContext(context).draw()

    const tabStave = new TabStave(MARGIN_X, y + TAB_Y_OFFSET, staveWidth, {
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
    // 依小節慣例自動補升降記號（重複音不重畫）
    const voice = new Voice({
      num_beats: segment.notes.length,
      beat_value: 4,
    }).addTickables(staveNotes)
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
  })
}
