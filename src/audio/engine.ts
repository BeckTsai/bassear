import * as Tone from 'tone'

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

let clickSynth: Tone.MembraneSynth | null = null
let bassSynth: Tone.Synth | null = null
let padSynth: Tone.PolySynth | null = null

let metronomeEventId: number | null = null
let playbackEventIds: number[] = []

function getClickSynth(): Tone.MembraneSynth {
  clickSynth ??= new Tone.MembraneSynth({
    pitchDecay: 0.008,
    octaves: 2,
    envelope: { attack: 0.001, decay: 0.08, sustain: 0, release: 0.05 },
    volume: -8,
  }).toDestination()
  return clickSynth
}

function getBassSynth(): Tone.Synth {
  bassSynth ??= new Tone.Synth({
    oscillator: { type: 'triangle' },
    envelope: { attack: 0.01, decay: 0.2, sustain: 0.5, release: 0.2 },
    volume: -4,
  }).toDestination()
  return bassSynth
}

function getPadSynth(): Tone.PolySynth {
  padSynth ??= new Tone.PolySynth(Tone.Synth, {
    oscillator: { type: 'sine' },
    envelope: { attack: 0.05, decay: 0.3, sustain: 0.6, release: 0.4 },
    volume: -16,
  }).toDestination()
  return padSynth
}

/** iOS Safari 需在使用者手勢內呼叫一次 */
export async function ensureAudioStarted(): Promise<void> {
  await Tone.start()
}

export function setBpm(bpm: number): void {
  Tone.getTransport().bpm.value = bpm
}

export function isMetronomeRunning(): boolean {
  return metronomeEventId !== null
}

export function startMetronome(): void {
  if (metronomeEventId !== null) return
  const transport = Tone.getTransport()
  let beat = 0
  metronomeEventId = transport.scheduleRepeat((time) => {
    getClickSynth().triggerAttackRelease(beat % 4 === 0 ? 'G4' : 'C4', '32n', time)
    beat++
  }, '4n')
  if (transport.state !== 'started') transport.start()
}

export function stopMetronome(): void {
  if (metronomeEventId === null) return
  Tone.getTransport().clear(metronomeEventId)
  metronomeEventId = null
  stopTransportIfIdle()
}

function midiToFreq(midi: number): number {
  return Tone.Frequency(midi, 'midi').toFrequency()
}

/** 依目前 BPM 以四分音符播放各段，段首觸發和弦 pad 與 onSegment 回呼 */
export function playSegments(
  segments: PlayableSegment[],
  options: PlayOptions,
): void {
  stopPlayback()
  const transport = Tone.getTransport()
  const beatSeconds = 60 / transport.bpm.value
  const startAt = transport.seconds + 0.15

  let beatOffset = 0
  for (const [index, segment] of segments.entries()) {
    const segmentStart = startAt + beatOffset * beatSeconds
    const segmentBeats = segment.noteMidis.length

    playbackEventIds.push(
      transport.schedule((time) => {
        Tone.getDraw().schedule(() => options.onSegment?.(index), time)
        if (options.padEnabled) {
          getPadSynth().triggerAttackRelease(
            segment.chordMidis.map(midiToFreq),
            segmentBeats * beatSeconds * 0.95,
            time,
          )
        }
      }, segmentStart),
    )

    for (const [i, midi] of segment.noteMidis.entries()) {
      playbackEventIds.push(
        transport.schedule((time) => {
          getBassSynth().triggerAttackRelease(
            midiToFreq(midi),
            beatSeconds * 0.85,
            time,
          )
        }, segmentStart + i * beatSeconds),
      )
    }
    beatOffset += segmentBeats
  }

  playbackEventIds.push(
    transport.schedule((time) => {
      Tone.getDraw().schedule(() => {
        options.onDone?.()
      }, time)
      stopPlayback()
    }, startAt + beatOffset * beatSeconds),
  )

  if (transport.state !== 'started') transport.start()
}

export function stopPlayback(): void {
  const transport = Tone.getTransport()
  for (const id of playbackEventIds) transport.clear(id)
  playbackEventIds = []
  padSynth?.releaseAll()
  stopTransportIfIdle()
}

function stopTransportIfIdle(): void {
  if (metronomeEventId === null && playbackEventIds.length === 0) {
    const transport = Tone.getTransport()
    transport.stop()
    transport.position = 0
    transport.seconds = 0
  }
}

/** 試聽和弦（M1 預覽用） */
export async function previewChord(midis: number[]): Promise<void> {
  await ensureAudioStarted()
  getPadSynth().triggerAttackRelease(midis.map(midiToFreq), 1.6)
}
