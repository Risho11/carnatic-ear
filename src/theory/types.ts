export const SWARA_IDS = ['S','R1','R2','R3','G1','G2','G3','M1','M2','P','D1','D2','D3','N1','N2','N3'] as const;
export type SwaraId = (typeof SWARA_IDS)[number];

export type GamakaTag = 'plain' | 'kampita' | 'jaru' | 'irakka' | 'nokku' | 'sphurita';

/** A swara in a given sthayi: -1 mandra, 0 madhya, 1 tara. Written ".N3", "G3", "S'". */
export interface Note { swara: SwaraId; octave: number }

export interface PrayogaNote { note: string; beats: number; gamaka?: GamakaTag }
export interface Prayoga { id: string; notes: PrayogaNote[]; flavor?: string }

export interface Raga {
  id: string;
  name: string;
  /** Melakarta number: its own for a melakarta, the parent's for a janya. */
  melakarta: number;
  arohanam: string[];
  avarohanam: string[];
  jeevaSwaras: SwaraId[];
  nyasaSwaras: SwaraId[];
  gamakaProfile: Partial<Record<SwaraId, GamakaTag[]>>;
  /** In words, how a swara moves in this raga. */
  movement?: Partial<Record<SwaraId, string>>;
  prayogas: Prayoga[];
  moodOrTime?: string[];
  /** Optional per-raga intonation, as ratios to Sa. */
  ratioOverrides?: Partial<Record<SwaraId, number>>;
}
