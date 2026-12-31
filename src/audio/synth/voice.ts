import { audioContext } from '../context';
import { centsToHz, type Contour } from '../../theory';

// Resonances of a sung "aa": [frequency Hz, Q, level]
const FORMANTS = [[730, 7, 1], [1150, 9, 0.6], [2700, 12, 0.22], [3500, 14, 0.12]];

/** Builds a voice-like sound for a contour: a rich source shaped by vowel formants, with breath and slight drift. */
export function scheduleVoice(ctx: BaseAudioContext, contour: Contour, saHz: number, start: number) {
  const end = start + contour.duration;
  const out = ctx.createGain();
  out.gain.setValueAtTime(0, start);
  out.gain.linearRampToValueAtTime(0.9, start + 0.12);
  for (const span of contour.spans.slice(1)) { // a light breath of articulation between swaras
    out.gain.setValueAtTime(0.9, start + span.start - 0.05);
    out.gain.linearRampToValueAtTime(0.65, start + span.start);
    out.gain.linearRampToValueAtTime(0.9, start + span.start + 0.07);
  }
  out.gain.setValueAtTime(0.9, end - 0.18);
  out.gain.linearRampToValueAtTime(0, end);
  out.connect(ctx.destination);

  const source = ctx.createOscillator();
  const harmonics = Float32Array.from({ length: 40 }, (_, n) => (n ? 1 / n ** 1.3 : 0));
  source.setPeriodicWave(ctx.createPeriodicWave(new Float32Array(40), harmonics));
  source.frequency.setValueAtTime(centsToHz(contour.points[0].cents, saHz), start);
  for (const p of contour.points) source.frequency.linearRampToValueAtTime(centsToHz(p.cents, saHz), start + p.t);

  // A real voice is never perfectly still: a few cents of slow drift.
  const drift = ctx.createOscillator();
  const driftDepth = ctx.createGain();
  drift.frequency.value = 5.2;
  driftDepth.gain.value = 5;
  drift.connect(driftDepth).connect(source.detune);

  const breath = ctx.createBufferSource();
  const noise = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noise.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  breath.buffer = noise;
  breath.loop = true;
  const breathLevel = ctx.createGain();
  breathLevel.gain.value = 0.012;
  breath.connect(breathLevel);

  const band = (type: BiquadFilterType, hz: number, q: number, level: number) => {
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    filter.type = type;
    filter.frequency.value = hz;
    filter.Q.value = q;
    gain.gain.value = level;
    source.connect(filter);
    breathLevel.connect(filter);
    filter.connect(gain).connect(out);
  };
  for (const [hz, q, level] of FORMANTS) band('bandpass', hz, q, level * 0.9);
  band('lowpass', 500, 0.5, 0.18); // chest body, keeps low Sa audible

  const nodes = [source, drift, breath];
  for (const node of nodes) { node.start(start); node.stop(end); }
  return { source, out, nodes };
}

/** Plays a contour. Returns a stop function. */
export function playContour(contour: Contour, saHz: number, onEnd?: () => void) {
  const ctx = audioContext();
  const { source, out, nodes } = scheduleVoice(ctx, contour, saHz, ctx.currentTime + 0.05);
  source.onended = () => { out.disconnect(); onEnd?.(); };
  return () => { source.onended = null; for (const n of nodes) n.stop(); out.disconnect(); };
}
