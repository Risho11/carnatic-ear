export interface PitchEstimate { hz: number; clarity: number }
/** Swap pitch trackers by implementing this and using it in pitch.worker.ts. */
export interface PitchDetector { detect(samples: Float32Array, sampleRate: number): PitchEstimate | null }
export interface PitchFrame { time: number; hz: number | null; clarity: number }
