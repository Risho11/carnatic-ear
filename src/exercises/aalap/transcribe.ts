import { CHROMATIC, label, nearestSwara, positionName, type Note, type Raga } from '../../theory';
import type { TracePoint } from '../spotter/scoring';

export interface Sung {
  name: string;
  note: Note;
  start: number;
  end: number;
  shake: boolean;
  inRaga: boolean;
}

const NEAR = 65; // cents from a raga swara that still counts as that swara

/** Names a pitch, without forcing something clearly outside the raga into it. */
export function nameOf(cents: number, raga: Raga): { name: string; note: Note; inRaga: boolean } {
  const own = nearestSwara(cents, raga);
  if (Math.abs(own.offset) <= NEAR) return { name: label(own.note), note: own.note, inRaga: true };
  const { note } = nearestSwara(cents, CHROMATIC);
  return { name: positionName(note.swara) + (note.octave > 0 ? "'" : ''), note, inRaga: false };
}

const sorted = (v: number[]) => [...v].sort((a, b) => a - b);

/** How often the pitch turns around by at least 50 cents: the mark of a shake. */
function turns(values: number[]) {
  let direction = 0, high = values[0], low = values[0], count = 0;
  for (const v of values) {
    high = Math.max(high, v);
    low = Math.min(low, v);
    if (direction !== -1 && high - v > 50) { if (direction) count++; direction = -1; low = v; }
    else if (direction !== 1 && v - low > 50) { if (direction) count++; direction = 1; high = v; }
  }
  return count;
}

/** The swaras that were rested on, in order. Passing slides are left out. */
export function transcribe(trace: TracePoint[], raga: Raga): Sung[] {
  const out: Sung[] = [];
  const around = (t: number, half: number, from: number) => {
    const values: number[] = [];
    let total = 0;
    for (let i = from; i < trace.length && trace[i].t <= t + half; i++) {
      if (trace[i].t < t - half) continue;
      total++;
      const c = trace[i].cents;
      if (c !== null) values.push(c);
    }
    return total && values.length / total > 0.8 ? values : [];
  };
  let first = 0;
  let run: (Sung & { last: number }) | null = null;
  const close = () => {
    if (run && run.end - run.start >= 0.14) {
      const previous = out[out.length - 1];
      if (previous && previous.name === run.name && run.start - previous.end < 0.35) {
        previous.end = run.end;
        previous.shake ||= run.shake;
      } else out.push({ name: run.name, note: run.note, start: run.start, end: run.end, shake: run.shake, inRaga: run.inRaga });
    }
    run = null;
  };
  for (const point of trace) {
    while (trace[first].t < point.t - 0.25) first++;
    if (point.cents === null) { close(); continue; }
    const short = sorted(around(point.t, 0.08, first));
    const long = around(point.t, 0.25, first);
    const range = long.length ? Math.max(...long) - Math.min(...long) : 0;
    const shake = range > 60 && range < 350 && turns(long) >= 3;
    const steady = short.length > 2 && short[short.length - 1] - short[0] < 70;
    if (!shake && !steady) { close(); continue; }
    // A shake is named by its upper side, where the swara usually sits.
    const value = shake ? sorted(long)[Math.floor(long.length * 0.75)] : short[short.length >> 1];
    const named = nameOf(value, raga);
    if (run && run.name === named.name) { run.end = point.t; run.shake ||= shake; }
    else { close(); run = { ...named, start: point.t, end: point.t, shake, last: point.t }; }
  }
  close();
  return out;
}

export interface Bloom { time: number; cents: number; strong: boolean; inRaga: boolean; name: string; swara: Note }

/** Feed live readings; returns a bloom once for each swara held for a third of a second. */
export function createHoldDetector(raga: Raga) {
  let window: { time: number; cents: number }[] = [];
  let bloomed: number | null = null;
  return (time: number, cents: number | null): Bloom | null => {
    if (cents === null) { window = []; bloomed = null; return null; }
    if (bloomed !== null && Math.abs(cents - bloomed) > 90) bloomed = null;
    window = [...window.filter((p) => time - p.time <= 0.34), { time, cents }];
    if (bloomed !== null || time - window[0].time < 0.3) return null;
    const values = sorted(window.map((p) => p.cents));
    if (values[values.length - 1] - values[0] > 70) return null;
    const middle = values[values.length >> 1];
    const named = nameOf(middle, raga);
    bloomed = middle;
    const strong = named.inRaga && (raga.nyasaSwaras.includes(named.note.swara) || named.note.swara === 'S');
    return { time, cents: middle, strong, inRaga: named.inRaga, name: named.name, swara: named.note };
  };
}
