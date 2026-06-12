// @vitest-environment jsdom
import { describe, expect, test, vi } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { ScoreView, type ScoreSegment } from './ScoreView'
import { TUNING_5, solveFingering } from '../core/fretboard'
import { generateSegments } from '../core/generator'
import { generateSolvedSegments } from '../core/solve'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true

// jsdom 沒有實作 SVG getBBox（VexFlow 用它量文字寬度），補一個固定尺寸的 stub
Object.defineProperty(SVGElement.prototype, 'getBBox', {
  value: () => ({ x: 0, y: 0, width: 20, height: 10 }),
  configurable: true,
})

function buildSegments(patternId: string): ScoreSegment[] {
  const window = patternId === 'two-octave'
    ? { lowFret: 0, span: 18 }
    : { lowFret: 1, span: 4 }
  return generateSegments({
    id: 'smoke',
    module: 'M1',
    quality: 'dim7',
    rootPc: 0,
    patternId,
    progression: 'single',
    positionWindow: window,
  }).map((segment) => {
    const positions = solveFingering(
      segment.notes.map((n) => n.midi),
      TUNING_5,
      window,
    )
    if (!positions) throw new Error(`煙霧測試資料無法運指：${segment.label}`)
    return { label: segment.label, notes: segment.notes, positions }
  })
}

/** 渲染並等待非同步的 VexFlow 動態載入完成 */
async function renderAndWait(
  segments: ScoreSegment[],
): Promise<HTMLDivElement> {
  const container = document.createElement('div')
  document.body.appendChild(container)
  const root = createRoot(container)
  act(() => {
    root.render(<ScoreView segments={segments} tuning={TUNING_5} />)
  })
  await vi.waitFor(() => {
    if (container.textContent?.includes('譜面渲染失敗')) return
    expect(container.querySelectorAll('svg')).toHaveLength(segments.length)
  })
  expect(container.textContent).not.toContain('譜面渲染失敗')
  return container
}

describe('ScoreView 渲染煙霧測試（jsdom）', () => {
  test('Cdim7 R357（含 B𝄫）渲染出 SVG 與 viewBox', async () => {
    const container = await renderAndWait(buildSegments('adj-asc-R'))
    const svg = container.querySelector('svg')!
    expect(svg.querySelectorAll('.vf-stavenote').length).toBeGreaterThan(0)
    // 可縮放：viewBox 已設定
    expect(svg.getAttribute('viewBox')).toMatch(/^0 0 \d+ \d+$/)
  })

  test('半音趨近與雙八度排列也能渲染', async () => {
    for (const patternId of ['approach', 'two-octave', 'alt-R537']) {
      await renderAndWait(buildSegments(patternId))
    }
  })

  test('五度圈 12 段全部渲染', async () => {
    const { solved } = generateSolvedSegments(
      {
        id: 'smoke-cycle',
        module: 'M1',
        quality: 'm7',
        rootPc: 0,
        patternId: 'adj-asc-R',
        progression: 'cycle-asc',
        positionWindow: { lowFret: 0, span: 5 },
      },
      TUNING_5,
    )
    expect(solved).toHaveLength(12)
    await renderAndWait(solved)
  })

  test('往返句（7 音）渲染', async () => {
    const { solved } = generateSolvedSegments(
      {
        id: 'smoke-retro',
        module: 'M1',
        quality: 'maj7',
        rootPc: 0,
        patternId: 'alt-R537',
        progression: 'single',
        retrograde: true,
        positionWindow: { lowFret: 0, span: 5 },
      },
      TUNING_5,
    )
    expect(solved[0].notes).toHaveLength(7)
    await renderAndWait(solved)
  })
})
