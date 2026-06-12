import { QUALITIES, QUALITY_IDS } from '../../core/qualities'
import { ROOT_SPELLINGS, formatNoteName } from '../../core/spelling'
import { heatLevel, type HeatmapGrid } from '../../storage/heatmap'

interface ProgressMatrixProps {
  grid: HeatmapGrid
}

/** 12 調 × 9 屬性練習熱度圖 */
export function ProgressMatrix({ grid }: ProgressMatrixProps) {
  return (
    <table className="progress-matrix">
      <thead>
        <tr>
          <th scope="col">屬性＼根音</th>
          {ROOT_SPELLINGS.map((name) => (
            <th scope="col" key={name.letter + name.accidental}>
              {formatNoteName(name)}
            </th>
          ))}
        </tr>
      </thead>
      <tbody>
        {QUALITY_IDS.map((qualityId) => (
          <tr key={qualityId}>
            <th scope="row">{QUALITIES[qualityId].label}</th>
            {Array.from({ length: 12 }, (_, pc) => {
              const count = grid[qualityId]?.[pc] ?? 0
              return (
                <td
                  key={pc}
                  className={`heat-${heatLevel(count)}`}
                  title={`${formatNoteName(ROOT_SPELLINGS[pc])}${QUALITIES[qualityId].label}：練過 ${count} 次`}
                >
                  {count > 0 ? count : ''}
                </td>
              )
            })}
          </tr>
        ))}
      </tbody>
    </table>
  )
}
