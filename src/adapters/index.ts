/** Boundaries for outside data and tools. Nothing here is implemented yet. */
import type { Contour, Raga } from '../theory';
import type { PitchFrame } from '../audio/pitch/types';

export interface RagaSource { load(): Promise<Raga[]> }              // TODO: TwelveSwaras-style reference JSON
export interface CompositionSource {                                 // TODO: Patantara / CompMusic metadata
  forRaga(ragaId: string): Promise<{ title: string; composer?: string; tala?: string }[]>;
}
export interface ContourImporter { import(file: Blob): Promise<Contour> } // TODO: Basic Pitch / Essentia.js exports
export interface OfflineAnalyzer { analyze(audio: AudioBuffer): Promise<PitchFrame[]> } // TODO: CREPE (TensorFlow.js)
