// @vitest-environment jsdom
import { describe, expect, test } from 'vitest'
import { act } from 'react'
import { createRoot } from 'react-dom/client'
import { FretboardView } from './FretboardView'
import { TUNING_5 } from '../../core/fretboard'
import { chordTonePositions } from '../../core/fretboardMap'

;(globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean }).IS_REACT_ACT_ENVIRONMENT =
  true

describe('FretboardView 渲染煙霧測試（jsdom）', () => {
  test('Cmaj7 全指板：圓點數量與映射一致、標題正確', () => {
    const container = document.createElement('div')
    document.body.appendChild(container)
    act(() => {
      createRoot(container).render(
        <FretboardView rootPc={0} qualityId="maj7" tuning={TUNING_5} />,
      )
    })
    expect(container.textContent).toContain('CMaj7 全指板 chord tone（0–24 格）')
    const expected = chordTonePositions(0, 'maj7', TUNING_5).length
    expect(container.querySelectorAll('circle')).toHaveLength(expected)
    // 5 條弦標示
    expect(container.querySelectorAll('svg line').length).toBeGreaterThan(24)
  })
})
