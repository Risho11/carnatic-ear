import type { Note, Raga, SwaraId } from './types';
import { SWARA_IDS } from './types';

/** Just-intonation ratios to Sa. Enharmonic names (e.g. R2 and G1) share one ratio. */
export const RATIOS: Record<SwaraId, number> = {
  S: 1, R1: 16 / 15, R2: 9 / 8, R3: 6 / 5, G1: 9 / 8, G2: 6 / 5, G3: 5 / 4,
  M1: 4 / 3, M2: 45 / 32, P: 3 / 2,
  D1: 8 / 5, D2: 5 / 3, D3: 9 / 5, N1: 5 / 3, N2: 9 / 5, N3: 15 / 8,
};

export const ratioToCents = (ratio: number) => 1200 * Math.log2(ratio);
export const hzToCents = (hz: number, saHz: number) => ratioToCents(hz / saHz);
export const centsToHz = (cents: number, saHz: number) => saHz * 2 ** (cents / 1200);

export function parseNote(text: string): Note {
  const m = /^(\.*)([SRGMPDN][123]?)('*)$/.exec(text);
  if (!m || !SWARA_IDS.includes(m[2] as SwaraId)) throw new Error(`Bad swara "${text}"`);
  return { swara: m[2] as SwaraId, octave: m[3].length - m[1].length };
}

export function noteCents(note: Note, raga?: Raga): number {
  return ratioToCents(raga?.ratioOverrides?.[note.swara] ?? RATIOS[note.swara]) + 1200 * note.octave;
}

/** The raga's distinct swaras within one octave, low to high. */
export function ragaSwaras(raga: Raga): SwaraId[] {
  const ids = [...raga.arohanam, ...raga.avarohanam].map((t) => parseNote(t).swara);
  return [...new Set(ids)].sort((a, b) => noteCents({ swara: a, octave: 0 }, raga) - noteCents({ swara: b, octave: 0 }, raga));
}

/** Nearest swarasthana of the raga, in any octave. */
export function nearestSwara(cents: number, raga: Raga): { note: Note; offset: number } {
  let best: { note: Note; offset: number } | undefined;
  const base = Math.floor(cents / 1200);
  for (const octave of [base - 1, base, base + 1]) {
    for (const swara of ragaSwaras(raga)) {
      const offset = cents - noteCents({ swara, octave }, raga);
      if (!best || Math.abs(offset) < Math.abs(best.offset)) best = { note: { swara, octave }, offset };
    }
  }
  return best!;
}

export const label = (n: Note) => (n.octave < 0 ? '.'.repeat(-n.octave) : '') + n.swara + "'".repeat(Math.max(0, n.octave));

/** The 12 distinct pitch positions; names that share a pitch are listed once. */
export const POSITIONS: SwaraId[] = ['S','R1','R2','R3','G3','M1','M2','P','D1','D2','D3','N3'];
const SHARED: Partial<Record<SwaraId, SwaraId>> = { R2: 'G1', R3: 'G2', D2: 'N1', D3: 'N2' };
export const positionName = (s: SwaraId) => (SHARED[s] ? `${s}/${SHARED[s]}` : s);
