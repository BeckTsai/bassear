import { useMemo } from 'react'
import { chordTonePositions } from '../../core/fretboardMap'
import { MAX_FRET, type Tuning } from '../../core/fretboard'
import { chordLabel, type QualityId } from '../../core/qualities'
import { ROOT_SPELLINGS, formatNoteName } from '../../core/spelling'
import { mod12 } from '../../core/pitch'
import type { Degree } from '../../core/spelling'

interface FretboardViewProps {
  rootPc: number
  qualityId: QualityId
  tuning: Tuning
}

const LABEL_WIDTH = 34
const NUT_WIDTH = 30
const FRET_WIDTH = 34
const STRING_GAP = 24
const TOP = 18
const BOTTOM = 26

/** 有定位點的格（12、24 雙點以粗體呈現） */
const MARKER_FRETS = [3, 5, 7, 9, 12, 15, 17, 19, 21, 24]

const DEGREE_COLORS: Record<number, string> = {
  1: '#2c5f8a',
  3: '#d97a26',
  5: '#3f8f4a',
  6: '#8a4fa3',
  7: '#8a4fa3',
}

function degreeChar(degree: Degree): string {
  return degree === 1 ? 'R' : String(degree)
}

/** 24 格全指板 chord tone 視圖（高音弦在上，與 TAB 一致） */
export function FretboardView({ rootPc, qualityId, tuning }: FretboardViewProps) {
  const positions = useMemo(
    () => chordTonePositions(rootPc, qualityId, tuning),
    [rootPc, qualityId, tuning],
  )

  const stringCount = tuning.openMidis.length
  const width = LABEL_WIDTH + NUT_WIDTH + MAX_FRET * FRET_WIDTH + 8
  const height = TOP + (stringCount - 1) * STRING_GAP + BOTTOM

  const stringY = (string: number) =>
    TOP + (stringCount - 1 - string) * STRING_GAP
  const fretX = (fret: number) =>
    fret === 0
      ? LABEL_WIDTH + NUT_WIDTH / 2
      : LABEL_WIDTH + NUT_WIDTH + (fret - 0.5) * FRET_WIDTH

  const nutX = LABEL_WIDTH + NUT_WIDTH

  return (
    <figure className="fretboard">
      <figcaption>
        {chordLabel(rootPc, qualityId)} 全指板 chord tone（0–{MAX_FRET} 格）
      </figcaption>
      <svg
        viewBox={`0 0 ${width} ${height}`}
        style={{ maxWidth: width }}
        role="img"
        aria-label="全指板 chord tone 位置圖"
      >
        {/* 弦 */}
        {tuning.openMidis.map((open, string) => (
          <g key={string}>
            <text
              x={LABEL_WIDTH - 8}
              y={stringY(string) + 4}
              textAnchor="end"
              fontSize={11}
              fill="#666"
            >
              {formatNoteName(ROOT_SPELLINGS[mod12(open)])}
            </text>
            <line
              x1={LABEL_WIDTH}
              y1={stringY(string)}
              x2={width - 8}
              y2={stringY(string)}
              stroke="#b5b1a8"
              strokeWidth={1 + (stringCount - 1 - string) * 0.25}
            />
          </g>
        ))}

        {/* 琴枕與琴格線 */}
        <line
          x1={nutX}
          y1={stringY(stringCount - 1) - 6}
          x2={nutX}
          y2={stringY(0) + 6}
          stroke="#444"
          strokeWidth={3}
        />
        {Array.from({ length: MAX_FRET }, (_, i) => i + 1).map((fret) => (
          <line
            key={fret}
            x1={LABEL_WIDTH + NUT_WIDTH + fret * FRET_WIDTH}
            y1={stringY(stringCount - 1) - 6}
            x2={LABEL_WIDTH + NUT_WIDTH + fret * FRET_WIDTH}
            y2={stringY(0) + 6}
            stroke="#d8d4cc"
          />
        ))}

        {/* 格數標記 */}
        {MARKER_FRETS.map((fret) => (
          <text
            key={fret}
            x={fretX(fret)}
            y={height - 8}
            textAnchor="middle"
            fontSize={10}
            fontWeight={fret % 12 === 0 ? 700 : 400}
            fill="#888"
          >
            {fret}
          </text>
        ))}

        {/* chord tone 圓點 */}
        {positions.map((p) => (
          <g key={`${p.string}-${p.fret}`}>
            <circle
              cx={fretX(p.fret)}
              cy={stringY(p.string)}
              r={9}
              fill={DEGREE_COLORS[p.degree] ?? '#555'}
              stroke={p.degree === 1 ? '#1a3a55' : 'none'}
              strokeWidth={p.degree === 1 ? 2 : 0}
              opacity={p.fret === 0 ? 0.85 : 1}
            />
            <text
              x={fretX(p.fret)}
              y={stringY(p.string) + 3.5}
              textAnchor="middle"
              fontSize={9.5}
              fontWeight={700}
              fill="#fff"
            >
              {degreeChar(p.degree)}
            </text>
          </g>
        ))}
      </svg>
    </figure>
  )
}
