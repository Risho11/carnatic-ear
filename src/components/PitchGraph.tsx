import { useEffect, useRef, type RefObject } from 'react';
import { hzToCents, noteCents, ragaSwaras, label, type Contour, type Raga } from '../theory';
import type { PitchFrame } from '../audio/pitch/types';
import { octaveShift, type TracePoint } from '../exercises/spotter/scoring';
import { readTheme } from '../styles/theme';
import { audioContext } from '../audio/context';
import type { Bloom } from '../exercises/aalap/transcribe';
import { sparkle } from './sparkle';

const WINDOW = 6; // seconds shown while idle
const GUTTER = 36;

export interface Attempt { start: number; trace: TracePoint[] }
/** A finished take being replayed: `from`..`to` are seconds into the take, `startedAt` is on the audio clock. */
export interface Playback { trace: TracePoint[]; from: number; to: number; startedAt: number }

interface Props {
  raga: Raga;
  saHz: number;
  target: Contour | null;
  attempt: RefObject<Attempt | null>;
  frames: RefObject<PitchFrame[]>;
  playback?: RefObject<Playback | null>;
  blooms?: RefObject<Bloom[]>;
  /** Audio-clock time at which the target started playing, while it is being heard. */
  heard?: RefObject<number | null>;
}

export function PitchGraph({ raga, saHz, target, attempt, frames, playback, blooms, heard }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const canvas = ref.current!;
    const g = canvas.getContext('2d')!;
    const c = readTheme();
    const targetCents = target?.points.map((p) => p.cents) ?? [];
    const low = Math.min(-350, ...targetCents.map((v) => v - 200));
    const high = Math.max(1450, ...targetCents.map((v) => v + 200));
    const grid = document.createElement('canvas');
    let raf = 0;

    const draw = () => {
      raf = requestAnimationFrame(draw);
      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      const pw = Math.round(w * ratio), ph = Math.round(h * ratio);
      if (!pw || !ph) return; // hidden
      const y = (cents: number) => h - ((cents - low) / (high - low)) * h;
      if (canvas.width !== pw || canvas.height !== ph || grid.width !== pw || grid.height !== ph) {
        canvas.width = grid.width = pw;
        canvas.height = grid.height = ph;
        drawGrid(grid.getContext('2d')!);
      }
      g.setTransform(1, 0, 0, 1, 0, 0);
      g.clearRect(0, 0, pw, ph);
      g.drawImage(grid, 0, 0);
      g.setTransform(ratio, 0, 0, ratio, 0, 0);

      function drawGrid(g: CanvasRenderingContext2D) {
        g.setTransform(ratio, 0, 0, ratio, 0, 0);
        // Gridlines. Emphasis is carried by weight and markers as well as colour.
        g.textBaseline = 'middle';
        for (const octave of [-1, 0, 1]) {
          for (const swara of ragaSwaras(raga)) {
            const cents = noteCents({ swara, octave }, raga);
            if (cents < low || cents > high) continue;
            const isSa = swara === 'S';
            const jeeva = raga.jeevaSwaras.includes(swara);
            const gy = y(cents);
            g.strokeStyle = isSa || jeeva ? c.saffron : c.slate;
            g.globalAlpha = isSa || jeeva ? 0.55 : 1;
            g.lineWidth = isSa ? 2.5 : jeeva ? 2 : 1;
            g.beginPath();
            const wavy = raga.gamakaProfile[swara]?.some((t) => t === 'kampita' || t === 'irakka');
            for (let x = GUTTER; x <= w; x += 3) {
              const dy = wavy ? Math.sin(x / 5) * 2 : 0;
              if (x === GUTTER) g.moveTo(x, gy + dy); else g.lineTo(x, gy + dy);
            }
            g.stroke();
            g.globalAlpha = 1;
            g.fillStyle = isSa || jeeva ? c.saffron : c.muted;
            g.font = `400 ${octave === 0 ? 14 : 11}px ${c.fontSans}`;
            g.fillText(label({ swara, octave }), 4, gy);
            if (raga.nyasaSwaras.includes(swara)) g.fillRect(GUTTER - 5, gy - 2, 4, 4);
          }
        }
      }

      const last = frames.current.at(-1)?.time;
      // Keep scrolling while readings are arriving; hold still once the mic is off.
      const clock = last === undefined ? 0 : audioContext().currentTime;
      const now = last === undefined || clock - last > 0.25 ? last ?? 0 : clock;
      const current = attempt.current;
      const span = current && target ? target.duration + 1 : WINDOW;
      const x = (t: number) => GUTTER + (t / span) * (w - GUTTER);

      if (target) {
        const path = () => {
          g.beginPath();
          target.points.forEach((p, i) => {
            const px = current ? x(p.t) : GUTTER + (p.t / target.duration) * (w - GUTTER);
            if (i) g.lineTo(px, y(p.cents)); else g.moveTo(px, y(p.cents));
          });
          g.stroke();
        };
        g.lineCap = g.lineJoin = 'round';
        g.strokeStyle = c.clay;
        g.globalAlpha = 0.3;
        g.lineWidth = Math.max(6, (80 / (high - low)) * h); // the accepted ±40 cent zone
        path();
        g.globalAlpha = 0.9;
        g.lineWidth = 1.5;
        path();
        g.globalAlpha = 1;
      }

      const replay = playback?.current;
      const head = replay ? replay.from + Math.min(replay.to - replay.from, Math.max(0, audioContext().currentTime - replay.startedAt)) : 0;
      // Seconds to add to a point's t to get a fixed time, so sparkles travel with the line.
      const origin = replay ? head - WINDOW : current ? 0 : now - WINDOW;
      const trace: TracePoint[] = replay
        ? replay.trace.filter((p) => p.t <= head && p.t >= head - WINDOW).map((p) => ({ t: p.t - origin, cents: p.cents }))
        : current
        ? current.trace
        : frames.current.map((f) => ({ t: f.time - (now - WINDOW), cents: f.hz ? hzToCents(f.hz, saHz) : null }));
      // Draw an attempt beside its target; otherwise only move a voice that has left the graph.
      const middle = targetCents.length ? [...targetCents].sort((a, b) => a - b)[targetCents.length >> 1] : 600;
      const recent = current ? trace : trace.slice(-60);
      let shift = octaveShift(recent, middle);
      if (!current && octaveShift(recent, (low + high) / 2) === 0) shift = 0;

      g.strokeStyle = c.voice;
      g.lineWidth = 3;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      let pen = false;
      for (const p of trace) {
        if (p.cents === null || p.t < 0) { pen = false; continue; }
        if (pen) g.lineTo(x(p.t), y(p.cents - shift)); else g.moveTo(x(p.t), y(p.cents - shift));
        pen = true;
      }
      g.stroke();

      // While the target is being heard, a light runs along it in time with the sound.
      const started = heard?.current;
      if (target && !current && started != null) {
        const elapsed = Math.min(target.duration, Math.max(0, audioContext().currentTime - started));
        const along = (t: number) => GUTTER + (t / target.duration) * (w - GUTTER);
        const done = target.points.filter((p) => p.t <= elapsed);
        g.strokeStyle = c.voice;
        g.lineWidth = 4;
        g.beginPath();
        done.forEach((p, i) => { if (i) g.lineTo(along(p.t), y(p.cents)); else g.moveTo(along(p.t), y(p.cents)); });
        g.stroke();
        const tip = done.at(-1);
        if (tip) {
          [0.2, 0.45, 0.75].forEach((back, i) => {
            const p = done[done.length - 1 - Math.round(back * 100)];
            if (p) sparkle(g, along(p.t), y(p.cents) + (i % 2 ? -13 : 14), 5 + i, [c.saffron, c.ink, c.good][i]);
          });
          g.fillStyle = c.voice;
          g.strokeStyle = c.ink;
          g.lineWidth = 2;
          g.beginPath();
          g.arc(along(tip.t), y(tip.cents), 7, 0, 2 * Math.PI);
          g.fill();
          g.stroke();
        }
        return;
      }

      // Sparkles scattered along the voice, and a bright point at its tip.
      const colors = [c.saffron, c.ink, c.voice, c.good];
      let mark = NaN, tip: TracePoint | undefined;
      for (const p of trace) {
        if (p.cents === null || p.t < 0) continue;
        const key = Math.floor((p.t + origin) / 0.45);
        if (key !== mark && !Number.isNaN(mark)) sparkle(g, x(p.t), y(p.cents - shift) + (key % 2 ? -13 : 14), 4 + (key % 3) * 2, colors[key % 4]);
        mark = key;
        tip = p;
      }
      for (const bloom of blooms?.current ?? []) {
        const age = now - bloom.time;
        const bx = x(bloom.time - origin);
        if (replay || bx < GUTTER) continue;
        const by = y(bloom.cents - shift);
        const burst = Math.min(1, age / 0.9);
        if (burst < 1) {
          const count = bloom.strong ? 10 : 6, reach = (bloom.strong ? 46 : 28) * burst;
          g.globalAlpha = 1 - burst * 0.7;
          for (let i = 0; i < count; i++) {
            const angle = (i / count) * 2 * Math.PI;
            sparkle(g, bx + Math.cos(angle) * reach, by + Math.sin(angle) * reach, bloom.inRaga ? 7 : 4, bloom.inRaga ? colors[i % 4] : c.muted);
          }
          g.globalAlpha = 1;
        }
        sparkle(g, bx, by, bloom.strong ? 9 : 6, bloom.inRaga ? c.saffron : c.muted);
      }
      if (tip && tip.cents !== null) {
        g.fillStyle = c.voice;
        g.strokeStyle = c.ink;
        g.lineWidth = 2;
        g.beginPath();
        g.arc(x(tip.t), y(tip.cents - shift), 6, 0, 2 * Math.PI);
        g.fill();
        g.stroke();
      }
    };
    draw();
    return () => cancelAnimationFrame(raf);
  }, [raga, saHz, target, attempt, frames, playback, blooms, heard]);

  return <canvas ref={ref} className="h-full w-full" role="img" aria-label="Your pitch against the swara lines" />;
}
