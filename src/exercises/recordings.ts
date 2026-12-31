import type { Contour, ContourPoint } from '../theory';

export interface Recording {
  id: string;
  ragaId: string;
  kattai: number;
  name: string;
  audio: Blob;
  /** Seconds of audio to skip before the singing starts. */
  trimStart: number;
  contour: Contour;
}

/** Turns pitch readings into a target contour with a point every 10 ms; short breaths hold the last pitch. */
export function contourFromTrace(trace: { t: number; cents: number | null }[]): { contour: Contour; trimStart: number } | null {
  const voiced = trace.filter((p): p is ContourPoint => p.cents !== null && p.t >= 0);
  if (voiced.length < 20) return null;
  const first = voiced[0].t;
  const duration = voiced[voiced.length - 1].t - first;
  if (duration < 0.5) return null;
  const points: ContourPoint[] = [];
  let i = 0;
  for (let n = 0; n * 0.01 <= duration; n++) {
    const t = n * 0.01;
    while (i < voiced.length - 2 && voiced[i + 1].t - first <= t) i++;
    const a = voiced[i], b = voiced[i + 1];
    const gap = b.t - a.t;
    const x = gap > 0.15 ? 0 : Math.min(1, Math.max(0, (t - (a.t - first)) / gap));
    points.push({ t, cents: a.cents + (b.cents - a.cents) * x });
  }
  return { contour: { points, duration, spans: [] }, trimStart: first };
}
