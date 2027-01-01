import { nearestSwara, type Raga } from '../../theory';
import type { TracePoint } from '../spotter/scoring';

/** Swaras a phrase may come to rest on at sam. */
export const landingSwaras = (raga: Raga) => [...new Set(['S', ...(raga.nyasaSwaras.length ? raga.nyasaSwaras : ['P'])])];

/** Was the singer holding a resting swara around this sam? `null` means they were not singing there. */
export function judgeLanding(trace: TracePoint[], sam: number, beatSeconds: number, raga: Raga): boolean | null {
  const values = trace
    .filter((p) => p.t >= sam - 0.15 * beatSeconds && p.t <= sam + 0.6 * beatSeconds)
    .flatMap((p) => (p.cents === null ? [] : [p.cents]))
    .sort((a, b) => a - b);
  if (values.length < 5) return null;
  const { note, offset } = nearestSwara(values[values.length >> 1], raga);
  const held = values.filter((v) => Math.abs(v - values[values.length >> 1]) < 60).length / values.length;
  return held > 0.6 && Math.abs(offset) < 60 && landingSwaras(raga).includes(note.swara);
}
