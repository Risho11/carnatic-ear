import { audioContext } from '../context';
import type { Tala } from '../../theory/tala';

/** Clicks a tala from `start` (audio clock): sam is brightest, claps firm, finger counts and waves soft. */
export function startClicks(tala: Tala, beatSeconds: number, start: number) {
  const ctx = audioContext();
  const out = ctx.createGain();
  out.connect(ctx.destination);
  let n = 0;
  const schedule = () => {
    while (start + n * beatSeconds < ctx.currentTime + 0.25) {
      const at = start + n * beatSeconds;
      const beat = n % tala.beats.length;
      const kriya = tala.beats[beat];
      n++;
      if (at < ctx.currentTime - 0.02) continue;
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.value = beat === 0 ? 1600 : kriya === 'clap' ? 1100 : kriya === 'wave' ? 620 : 800;
      gain.gain.setValueAtTime(beat === 0 ? 0.5 : kriya === 'clap' ? 0.35 : kriya === 'rest' ? 0.08 : 0.18, at);
      gain.gain.exponentialRampToValueAtTime(0.001, at + 0.07);
      osc.connect(gain).connect(out);
      osc.start(at);
      osc.stop(at + 0.08);
    }
  };
  schedule();
  const timer = window.setInterval(schedule, 60);
  return () => { window.clearInterval(timer); out.disconnect(); };
}
