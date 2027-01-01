import gamakaData from './gamakas.json';
import type { GamakaTag, Prayoga, Raga } from './types';
import { noteCents, parseNote, ragaSwaras } from './tuning';

export interface ContourPoint { t: number; cents: number }
export interface Contour { points: ContourPoint[]; duration: number; spans: { start: number; end: number; note: string }[] }

export const BEAT_SECONDS = 0.28;
const STEP = 0.01;
/** Per raga, per swara, per direction of approach: [fraction of the movement, cents from the swara]. */
type Shapes = Record<string, Record<string, Partial<Record<'up' | 'down' | 'same', number[][]>>>>;
const SHAPES = gamakaData as unknown as Shapes;
const MOVE_SECONDS = 0.45; // longer notes make their movement, then settle on the swara
const KAMPITA_CYCLE = 0.14; // seconds
const KAMPITA_ONSET = 0.08;

/**
 * Turns a prayoga into a timed pitch curve, used both for playback and as the target on the graph.
 * The gamaka shapes are deliberate approximations; recorded contours can replace them (adapters/).
 */
export function renderContour(prayoga: Prayoga, raga: Raga, unit = BEAT_SECONDS): Contour {
  const scale = [-1, 0, 1, 2].flatMap((octave) => ragaSwaras(raga).map((swara) => noteCents({ swara, octave }, raga)));
  const points: ContourPoint[] = [];
  const spans: Contour['spans'] = [];
  let start = 0;
  let previous: number | undefined;
  for (const { note, beats, gamaka = 'plain' } of prayoga.notes) {
    const target = noteCents(parseNote(note), raga);
    const below = Math.max(...scale.filter((c) => c < target - 1));
    const above = Math.min(...scale.filter((c) => c > target + 1));
    const length = beats * unit;
    const way = previous === undefined || Math.abs(previous - target) < 1 ? 'same' : previous < target ? 'up' : 'down';
    const own = SHAPES[raga.id]?.[parseNote(note).swara];
    const measured = gamaka === 'kampita' ? own?.[way] ?? own?.same : undefined;
    for (let t = 0; t < length - 1e-9; t += STEP) {
      const cents = measured
        ? follow(measured, t, Math.min(length, MOVE_SECONDS), target, previous)
        : shape(gamaka, t, length, target, previous ?? (gamaka === 'plain' ? target : below), below, above);
      points.push({ t: start + t, cents });
    }
    spans.push({ start, end: start + length, note });
    start += length;
    previous = target;
  }
  return { points, duration: start, spans };
}

function shape(tag: GamakaTag, t: number, length: number, target: number, from: number, below: number, above: number) {
  const ease = (x: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2;
  switch (tag) {
    case 'kampita': { // one quick dip and back, shaped after measurements of a sung reference
      const x = (t - KAMPITA_ONSET) / KAMPITA_CYCLE;
      if (x <= 0) return from + (target - from) * ease(t / KAMPITA_ONSET); // glide in
      if (x >= 1) return target;
      return target - Math.min(90, target - below) * (1 - Math.cos(2 * Math.PI * x)) / 2;
    }
    case 'irakka': { // stoop: come down from the swara above, then lean toward the one below and return
      if (t < 0.14) return above + (target - above) * ease(t / 0.14);
      const x = (t - 0.14) / Math.min(0.28, Math.max(0.1, length - 0.14));
      return x < 1 ? target - (target - below) * 0.6 * Math.sin(Math.PI * x) : target;
    }
    case 'jaru': return from + (target - from) * ease(t / (length * 0.5));
    case 'nokku': return above + (target - above) * ease(t / 0.12);
    case 'sphurita': {
      const x = (t - length * 0.4) / 0.14;
      return x > 0 && x < 1 ? target - (target - below) * Math.sin(Math.PI * x) : target;
    }
    default: return from + (target - from) * ease(t / Math.min(0.2, length * 0.4)); // voices glide between swaras
  }
}

/** A single steady swara, as a contour. */
export const holdContour = (note: string, raga: Raga, seconds = 2.5): Contour =>
  renderContour({ id: note, notes: [{ note, beats: seconds / BEAT_SECONDS }] }, raga);

/** Traces a raga's own movement for a swara, gliding in from wherever the voice was. */
function follow(frames: number[][], t: number, moving: number, target: number, from?: number) {
  const ease = (x: number) => (1 - Math.cos(Math.PI * Math.min(1, Math.max(0, x)))) / 2;
  const at = (f: number) => {
    const i = Math.max(1, frames.findIndex(([edge]) => edge >= f));
    const [a, x] = frames[i - 1], [b, y] = frames[i];
    return target + x + (y - x) * ease((f - a) / (b - a || 1));
  };
  if (t >= moving) return at(1) + (target - at(1)) * ease((t - moving) / 0.1);
  const value = at(t / moving);
  return from === undefined ? value : from + (value - from) * ease(t / Math.min(0.08, moving * 0.25));
}
