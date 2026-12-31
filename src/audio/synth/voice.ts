import { audioContext } from '../context';
import { centsToHz, type Contour } from '../../theory';

/** Plays a contour with a soft reed-like tone. Returns a stop function. */
export function playContour(contour: Contour, saHz: number, onEnd?: () => void) {
  const ctx = audioContext();
  const start = ctx.currentTime + 0.05;
  const end = start + contour.duration;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(7), new Float32Array([0, 1, 0.5, 0.35, 0.2, 0.1, 0.05])));
  osc.frequency.setValueAtTime(centsToHz(contour.points[0].cents, saHz), start);
  for (const p of contour.points) osc.frequency.linearRampToValueAtTime(centsToHz(p.cents, saHz), start + p.t);
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(0.25, start + 0.06);
  gain.gain.setValueAtTime(0.25, end - 0.1);
  gain.gain.linearRampToValueAtTime(0, end);
  osc.connect(gain).connect(ctx.destination);
  osc.start(start);
  osc.stop(end);
  osc.onended = () => { gain.disconnect(); onEnd?.(); };
  return () => { osc.onended = null; osc.stop(); gain.disconnect(); };
}
