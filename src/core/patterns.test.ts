import { describe, expect, test } from 'vitest'
import { formatNoteName } from './spelling'
import {
  PATTERNS,
  appendRetrograde,
  getPattern,
  realizePattern,
} from './patterns'

/** C2 = MIDI 36，後續測試的參考根音 */
const C2 = 36

function midis(patternId: string, qualityId = 'maj7' as const, rootPc = 0) {
  return realizePattern(patternId, qualityId, rootPc, C2).map((n) => n.midi)
}

describe('PATTERNS 清單（附錄規格）', () => {
  test('共 22 條：相鄰 8 ＋ 交替 10 ＋ 轉位連續 2 ＋ 雙八度 ＋ 半音趨近', () => {
    expect(PATTERNS).toHaveLength(22)
    expect(PATTERNS.filter((p) => p.kind === 'adjacent')).toHaveLength(8)
    expect(PATTERNS.filter((p) => p.kind === 'alternating')).toHaveLength(10)
    expect(PATTERNS.filter((p) => p.kind === 'inversions')).toHaveLength(2)
    expect(PATTERNS.filter((p) => p.kind === 'twoOctave')).toHaveLength(1)
    expect(PATTERNS.filter((p) => p.kind === 'approach')).toHaveLength(1)
  })

  test('交替排列依書中順序：R537、5R73、R735、537R、R375、573R、3R57、7R53、735R、357R', () => {
    const labels = PATTERNS.filter((p) => p.kind === 'alternating').map(
      (p) => p.label,
    )
    expect(labels).toEqual([
      'R537',
      '5R73',
      'R735',
      '537R',
      'R375',
      '573R',
      '3R57',
      '7R53',
      '735R',
      '357R',
    ])
  })
})

describe('相鄰排列（方向性實現：下一音為上/下最近的和弦音）', () => {
  test('上行自 R（R357）：C2 E2 G2 B2', () => {
    expect(midis('adj-asc-R')).toEqual([36, 40, 43, 47])
  })

  test('上行自 3（357R）：E2 G2 B2 C3（根音翻上八度）', () => {
    expect(midis('adj-asc-3')).toEqual([40, 43, 47, 48])
  })

  test('上行自 7（73R5）：B2 C3 E3 G3', () => {
    expect(midis('adj-asc-7')).toEqual([47, 48, 52, 55])
  })

  test('下行自 R（R753）：C2 B1 G1 E1', () => {
    expect(midis('adj-desc-R')).toEqual([36, 35, 31, 28])
  })

  test('下行自 7（753R）：B2 G2 E2 C2', () => {
    expect(midis('adj-desc-7')).toEqual([47, 43, 40, 36])
  })

  test('下行自 3（3R75）：E2 C2 B1 G1', () => {
    expect(midis('adj-desc-3')).toEqual([40, 36, 35, 31])
  })
})

describe('交替排列（單八度框架實現）', () => {
  test('R537（Cm7）：C2 G2 E♭2 B♭2', () => {
    expect(realizePattern('alt-R537', 'm7', 0, C2).map((n) => n.midi)).toEqual([
      36, 43, 39, 46,
    ])
  })

  test('357R（框架實現，根音在底）：E2 G2 B2 C2', () => {
    expect(midis('alt-357R')).toEqual([40, 43, 47, 36])
  })

  test('appendRetrograde：往返句（回文，結尾回到起音）', () => {
    const forward = realizePattern('alt-R537', 'maj7', 0, C2)
    const phrase = appendRetrograde(forward)
    expect(phrase.map((n) => n.midi)).toEqual([36, 43, 40, 47, 40, 43, 36])
  })
})

describe('轉位連續句（原位→各轉位串接，書 pp.4–16 型）', () => {
  test('Cmaj7 轉位上行：R357｜357R｜573R｜73R5 共 16 音爬升', () => {
    expect(midis('inv-asc')).toEqual([
      36, 40, 43, 47,
      40, 43, 47, 48,
      43, 47, 48, 52,
      47, 48, 52, 55,
    ])
  })

  test('Cmaj7 轉位下行：753R｜53R7｜3R75｜R753 共 16 音下行', () => {
    expect(midis('inv-desc')).toEqual([
      47, 43, 40, 36,
      43, 40, 36, 35,
      40, 36, 35, 31,
      36, 35, 31, 28,
    ])
  })

  test('轉位上行的 degree 順序跟著槽位輪轉', () => {
    const degrees = realizePattern('inv-asc', 'maj7', 0, C2).map(
      (n) => n.degree,
    )
    expect(degrees.slice(0, 8)).toEqual([1, 3, 5, 7, 3, 5, 7, 1])
  })

  test('Cm6 轉位上行可實現（第四槽為 6 度）', () => {
    const notes = realizePattern('inv-asc', 'm6', 0, C2)
    expect(notes).toHaveLength(16)
    expect(notes[3].degree).toBe(6)
  })
})

describe('雙八度上行跑句', () => {
  test('Cmaj7：R357 連跑兩個八度、終於高八度根音（9 音）', () => {
    expect(midis('two-octave')).toEqual([36, 40, 43, 47, 48, 52, 55, 59, 60])
  })
})

describe('半音下行趨近（approach from below）', () => {
  test('Cmaj7：每個和弦音前加低半音趨近音（8 音）', () => {
    expect(midis('approach')).toEqual([35, 36, 39, 40, 42, 43, 46, 47])
  })

  test('趨近音標記 isApproach，和弦音不標', () => {
    const notes = realizePattern('approach', 'maj7', 0, C2)
    expect(notes.map((n) => n.isApproach ?? false)).toEqual([
      true, false, true, false, true, false, true, false,
    ])
  })

  test('趨近音拼法：取升降記號較少者，同分取下方字母（升記號側）', () => {
    const names = realizePattern('approach', 'maj7', 0, C2).map((n) =>
      formatNoteName(n.name),
    )
    // Cmaj7 = C E G B → 趨近音 B、D♯、F♯、A♯
    expect(names).toEqual(['B', 'C', 'D♯', 'E', 'F♯', 'G', 'A♯', 'B'])
  })

  test('趨近 E♭（Cm7 的 3rd）拼 D 不拼 E𝄫', () => {
    const names = realizePattern('approach', 'm7', 0, C2).map((n) =>
      formatNoteName(n.name),
    )
    expect(names[2]).toBe('D')
  })
})

describe('m6 屬性（第四槽為 6 度）', () => {
  test('Cm6 上行自 R：C2 E♭2 G2 A2', () => {
    expect(realizePattern('adj-asc-R', 'm6', 0, C2).map((n) => n.midi)).toEqual(
      [36, 39, 43, 45],
    )
    expect(
      realizePattern('adj-asc-R', 'm6', 0, C2).map((n) => n.degree),
    ).toEqual([1, 3, 5, 6])
  })
})

describe('getPattern', () => {
  test('未知 pattern id 丟出例外', () => {
    expect(() => getPattern('nope')).toThrow()
  })
})
