import { PitchDetector } from 'pitchy'
import type { DetectionFrame } from './noteTracker'

export interface InputSession {
  sampleRate: number
  stop(): void
}

/**
 * 錄音介面 DI 輸入管線：getUserMedia → AnalyserNode → pitchy（MPM）。
 * PLAN.md §5：constraints 必須關閉 echoCancellation / noiseSuppression /
 * autoGainControl，避免瀏覽器把 DI 訊號當人聲處理；
 * 低音 B（30.87Hz）需 ≥4096 樣本分析窗（48kHz 下約 85ms）。
 */
export async function startInput(
  onFrame: (frame: DetectionFrame) => void,
): Promise<InputSession> {
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: {
      echoCancellation: false,
      noiseSuppression: false,
      autoGainControl: false,
    },
  })

  const context = new AudioContext()
  await context.resume()
  const source = context.createMediaStreamSource(stream)
  const analyser = context.createAnalyser()
  analyser.fftSize = 4096
  source.connect(analyser)

  const buffer = new Float32Array(analyser.fftSize)
  const detector = PitchDetector.forFloat32Array(analyser.fftSize)

  let stopped = false
  let rafId = 0
  const loop = () => {
    if (stopped) return
    analyser.getFloatTimeDomainData(buffer)
    const [freq, clarity] = detector.findPitch(buffer, context.sampleRate)
    onFrame({
      freq: freq > 0 ? freq : null,
      clarity,
      timeMs: performance.now(),
    })
    rafId = requestAnimationFrame(loop)
  }
  rafId = requestAnimationFrame(loop)

  return {
    sampleRate: context.sampleRate,
    stop() {
      if (stopped) return
      stopped = true
      cancelAnimationFrame(rafId)
      source.disconnect()
      for (const track of stream.getTracks()) track.stop()
      void context.close()
    },
  }
}
