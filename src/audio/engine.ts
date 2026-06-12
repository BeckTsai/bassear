import type * as ToneType from 'tone'

type ToneModule = typeof ToneType

/** 一段可播放的練習：旋律音序＋伴奏和弦 */
export interface PlayableSegment {
  noteMidis: number[]
  chordMidis: number[]
}

export interface PlayOptions {
  padEnabled: boolean
  onSegment?: (index: number) => void
  onDone?: () => void
}

// Tone.js 延遲載入：首次音訊操作（必為使用者手勢）才下載模組
let tone: ToneModule | null = null
let tonePromise: Promise<ToneModule> | null = null
let desiredBpm = 80

async function loadTone(): Promise<ToneModule> {
  tonePromise ??= import('tone').then((mod) => {
    tone = mod
    mod.getTransport().bpm.value = desiredBpm
    return mod
  })
  return tonePromise
}

let clickSynth: ToneType.MembraneSynth | null = null
let bassSynth: ToneType.Synth | null = null
let padSynth: ToneType.PolySynth | null = null

let metronomeEventId: number | null = null
let playbackEventIds: number[] = []

function getClickSynth(T: ToneModule): ToneType.MembraneSynth {
  clickSynth ??= new T.MembraneSynth({
    pitchDecay: 0.008,
    octaves: 2,
    envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.05 },
    volume: -8,
  }).toDestination()
  return clickSynth
}

function getBassSynth(T: ToneModule): ToneType.Synth {
  bassSynth ??= new T.Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.01, decay: 0.2, sustain: 0.5, release: 0.2 },
    volume: -4,
  }).toDestination()
  return bassSynth
}

function getPadSynth(T: ToneModule): ToneType.PolySynth {
  padSynth ??= new T.PolySynth(T.Synth, {
    oscillator: { type: 'sine' },
    envelope: { attack: 0.05, decay: 0.3, sustain: 0.6, release: 0.4 },
    volume: -16,
  }).toDestination()
  return padSynth
}

/** iOS Safari 需在使用者手勢內呼叫一次 */
export async function ensureAudioStarted(): Promise<void> {
  const T = await loadTone()
  await T.start()
}

/** 同步介面：Tone 未載入時先記住，載入後套用 */
export function setBpm(bpm: number): void {
  desiredBpm = bpm
  if (tone) tone.getTransport().bpm.value = bpm
}

export function isMetronomeRunning(): boolean {
  return metronomeEventId !== null
}

/** 下一個四分音符拍點（tick）；transport 未跑則從 0 起 */
function nextBeatTicks(T: ToneModule): number {
  const transport = T.getTransport()
  if (transport.state !== 'started') return 0
  const ppq = transport.PPQ
  return (Math.floor(transport.ticks / ppq) + 1) * ppq
}

function startTransportIfNeeded(T: ToneModule): void {
  const transport = T.getTransport()
  if (transport.state !== 'started') transport.start('+0.05')
}

export async function startMetronome(): Promise<void> {
  if (metronomeEventId !== null) return
  const T = await loadTone()
  const transport = T.getTransport()
  let beat = 0
  metronomeEventId = transport.scheduleRepeat(
    (time) => {
      getClickSynth(T).triggerAttackRelease(
        beat % 4 === 0 ? 'G4' : 'C4',
        '32n',
        time,
      )
      beat++
    },
    '4n',
    `${nextBeatTicks(T)}i`,
  )
  startTransportIfNeeded(T)
}

export function stopMetronome(): void {
  if (metronomeEventId === null || !tone) return
  tone.getTransport().clear(metronomeEventId)
  metronomeEventId = null
  stopTransportIfIdle()
}

function midiToFreq(T: ToneModule, midi: number): number {
  return T.Frequency(midi, 'midi').toFrequency()
}

/**
 * 以四分音符播放各段，段首觸發和弦 pad 與 onSegment 回呼。
 * 全部以 Transport tick 排程：與節拍器同一拍格，播放中改 BPM 會一起跟著走。
 */
export async function playSegments(
  segments: PlayableSegment[],
  options: PlayOptions,
): Promise<void> {
  const T = await loadTone()
  stopPlayback()
  const transport = T.getTransport()
  const ppq = transport.PPQ
  const startTick = nextBeatTicks(T)

  const beatSeconds = () => 60 / transport.bpm.value

  let beatOffset = 0
  for (const [index, segment] of segments.entries()) {
    const segmentTick = startTick + beatOffset * ppq
    const segmentBeats = segment.noteMidis.length

    playbackEventIds.push(
      transport.schedule((time) => {
        T.getDraw().schedule(() => options.onSegment?.(index), time)
        if (options.padEnabled) {
          getPadSynth(T).triggerAttackRelease(
            segment.chordMidis.map((midi) => midiToFreq(T, midi)),
            segmentBeats * beatSeconds() * 0.95,
            time,
          )
        }
      }, `${segmentTick}i`),
    )

    for (const [i, midi] of segment.noteMidis.entries()) {
      playbackEventIds.push(
        transport.schedule((time) => {
          getBassSynth(T).triggerAttackRelease(
            midiToFreq(T, midi),
            beatSeconds() * 0.85,
            time,
          )
        }, `${segmentTick + i * ppq}i`),
      )
    }
    beatOffset += segmentBeats
  }

  playbackEventIds.push(
    transport.schedule((time) => {
      T.getDraw().schedule(() => options.onDone?.(), time)
      stopPlayback()
    }, `${startTick + beatOffset * ppq}i`),
  )

  startTransportIfNeeded(T)
}

export function stopPlayback(): void {
  if (!tone) return
  const transport = tone.getTransport()
  for (const id of playbackEventIds) transport.clear(id)
  playbackEventIds = []
  padSynth?.releaseAll()
  stopTransportIfIdle()
}

function stopTransportIfIdle(): void {
  if (!tone) return
  if (metronomeEventId === null && playbackEventIds.length === 0) {
    const transport = tone.getTransport()
    transport.stop()
    transport.position = 0
  }
}
