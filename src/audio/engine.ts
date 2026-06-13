import type * as ToneType from 'tone'
import { midiToFreq } from './freq'

type ToneModule = typeof ToneType

/** 練習音色 */
export type InstrumentId = 'piano' | 'triangle' | 'sine'

export const INSTRUMENT_OPTIONS: ReadonlyArray<{
  id: InstrumentId
  label: string
}> = [
  { id: 'piano', label: '鋼琴（取樣）' },
  { id: 'triangle', label: '三角波（合成）' },
  { id: 'sine', label: '正弦波（合成）' },
]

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
let triangleSynth: ToneType.Synth | null = null
let sineSynth: ToneType.Synth | null = null
let pianoSampler: ToneType.Sampler | null = null
let padSynth: ToneType.PolySynth | null = null

let metronomeEventId: number | null = null
let playbackEventIds: number[] = []

let instrumentId: InstrumentId = 'piano'
let a4 = 440

export function setInstrument(id: InstrumentId): void {
  instrumentId = id
}

/** 基準頻率 A4（預設 440Hz），合理範圍外直接拒絕 */
export function setA4(freq: number): void {
  if (!Number.isFinite(freq) || freq < 400 || freq > 480) return
  a4 = freq
}

function getClickSynth(T: ToneModule): ToneType.MembraneSynth {
  clickSynth ??= new T.MembraneSynth({
    pitchDecay: 0.008,
    octaves: 2,
    envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.05 },
    volume: -8,
  }).toDestination()
  return clickSynth
}

function getSynth(T: ToneModule, type: 'triangle' | 'sine'): ToneType.Synth {
  const existing = type === 'triangle' ? triangleSynth : sineSynth
  if (existing) return existing
  const synth = new T.Synth({
    oscillator: { type },
    envelope: { attack: 0.01, decay: 0.2, sustain: 0.5, release: 0.2 },
    volume: -4,
  }).toDestination()
  if (type === 'triangle') triangleSynth = synth
  else sineSynth = synth
  return synth
}

/** Salamander 鋼琴取樣（CDN，選用鋼琴音色時才下載） */
const PIANO_BASE_URL = 'https://tonejs.github.io/audio/salamander/'
const PIANO_URLS: Record<string, string> = {
  A0: 'A0.mp3',
  C1: 'C1.mp3',
  'D#1': 'Ds1.mp3',
  'F#1': 'Fs1.mp3',
  A1: 'A1.mp3',
  C2: 'C2.mp3',
  'D#2': 'Ds2.mp3',
  'F#2': 'Fs2.mp3',
  A2: 'A2.mp3',
  C3: 'C3.mp3',
  'D#3': 'Ds3.mp3',
  'F#3': 'Fs3.mp3',
  A3: 'A3.mp3',
  C4: 'C4.mp3',
  'D#4': 'Ds4.mp3',
  'F#4': 'Fs4.mp3',
  A4: 'A4.mp3',
  C5: 'C5.mp3',
}

function getPiano(T: ToneModule): ToneType.Sampler {
  pianoSampler ??= new T.Sampler({
    urls: PIANO_URLS,
    baseUrl: PIANO_BASE_URL,
    release: 0.6,
    volume: -2,
  }).toDestination()
  return pianoSampler
}

/** 鋼琴取樣需等下載完成；合成音色即時可用 */
async function ensureInstrumentReady(T: ToneModule): Promise<void> {
  if (instrumentId !== 'piano') return
  getPiano(T)
  await T.loaded()
}

function triggerNote(
  T: ToneModule,
  midi: number,
  durationSec: number,
  time: number,
): void {
  const freq = midiToFreq(midi, a4)
  if (instrumentId === 'piano') {
    getPiano(T).triggerAttackRelease(freq, durationSec, time)
  } else {
    getSynth(T, instrumentId).triggerAttackRelease(freq, durationSec, time)
  }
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

/**
 * 以四分音符播放各段，段首觸發和弦 pad 與 onSegment 回呼。
 * 全部以 Transport tick 排程：與節拍器同一拍格，播放中改 BPM 會一起跟著走。
 */
export async function playSegments(
  segments: PlayableSegment[],
  options: PlayOptions,
): Promise<void> {
  const T = await loadTone()
  await ensureInstrumentReady(T)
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
            segment.chordMidis.map((midi) => midiToFreq(midi, a4)),
            segmentBeats * beatSeconds() * 0.95,
            time,
          )
        }
      }, `${segmentTick}i`),
    )

    for (const [i, midi] of segment.noteMidis.entries()) {
      playbackEventIds.push(
        transport.schedule((time) => {
          triggerNote(T, midi, beatSeconds() * 0.85, time)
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

/** 即放單音（M2/M5 出題用）；可臨時指定音色（M5 三音色輪換） */
export async function playNoteOnce(
  midi: number,
  durationSec = 1.2,
  timbre?: InstrumentId,
): Promise<void> {
  const T = await loadTone()
  await T.start()
  const previous = instrumentId
  if (timbre) instrumentId = timbre
  await ensureInstrumentReady(T)
  triggerNote(T, midi, durationSec, T.now())
  instrumentId = previous
}

/** 終止式（I–IV–V–I）建立調性後播放單音（M2 出題） */
export async function playCadenceThenNote(
  chords: number[][],
  noteMidi: number,
): Promise<void> {
  const T = await loadTone()
  await T.start()
  await ensureInstrumentReady(T)
  const start = T.now() + 0.05
  const step = 0.9
  for (const [i, chord] of chords.entries()) {
    getPadSynth(T).triggerAttackRelease(
      chord.map((midi) => midiToFreq(midi, a4)),
      step * 0.9,
      start + i * step,
    )
  }
  triggerNote(T, noteMidi, 1.4, start + chords.length * step + 0.4)
}

/** 即放一個和弦（M3 聽辨出題用，不經 Transport） */
export async function playChordOnce(
  midis: number[],
  durationSec = 1.8,
): Promise<void> {
  const T = await loadTone()
  await T.start()
  getPadSynth(T).triggerAttackRelease(
    midis.map((midi) => midiToFreq(midi, a4)),
    durationSec,
  )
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
