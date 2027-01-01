import type { Contour } from '../../theory';

export interface TracePoint { t: number; cents: number | null }
export interface Score { percent: number; offset: number; shift: number; octave: number }

const TOLERANCE = 40; // cents
const MIN_VOICED_SECONDS = 0.4;

/**
 * Compares a sung trace with a target. Singing in another octave counts, and a late start
 * of up to 800 ms is forgiven. `percent` is the share of the target that was matched.
 */
export function scoreAttempt(trace: TracePoint[], target: Contour): Score | null {
  const voiced = trace.filter((p): p is { t: number; cents: number } => p.cents !== null);
  if (voiced.length < 2) return null;
  const step = (trace[trace.length - 1].t - trace[0].t) / (trace.length - 1);
  if (voiced.length * step < MIN_VOICED_SECONDS) return null;

  const at = (t: number) => target.points[Math.min(target.points.length - 1, Math.floor(t * 100))].cents;
  const sorted = voiced.map((p) => p.cents - target.points[Math.floor(target.points.length / 2)].cents).sort((a, b) => a - b);
  const octave = Math.round(sorted[sorted.length >> 1] / 1200);

  let best: Score | null = null;
  for (let shift = 0; shift <= 0.8001; shift += 0.05) {
    const inside = voiced.filter((p) => p.t >= shift && p.t - shift < target.duration);
    if (!inside.length) continue;
    const errors = inside.map((p) => p.cents - 1200 * octave - at(p.t - shift));
    const hits = errors.filter((e) => Math.abs(e) <= TOLERANCE).length;
    const percent = Math.min(100, Math.round((100 * hits * step) / (target.duration * 0.85)));
    const offset = Math.round([...errors].sort((a, b) => a - b)[errors.length >> 1]);
    if (!best || percent > best.percent) best = { percent, offset, shift, octave };
  }
  return best;
}

/** Cents to subtract so a voice singing whole octaves away from `centre` is drawn next to it. */
export function octaveShift(trace: TracePoint[], centre: number): number {
  const voiced = trace.flatMap((p) => (p.cents === null ? [] : [p.cents])).sort((a, b) => a - b);
  return voiced.length ? 1200 * Math.round((voiced[voiced.length >> 1] - centre) / 1200) : 0;
}
