import { audioContext } from '../context';

/** A synthesized tanpura: Pa, Sa', Sa', Sa plucked in a loop with a slow bright "jivari" sweep. */
export function createTanpura(saHz: number) {
  const ctx = audioContext();
  const out = ctx.createGain();
  out.gain.value = 0.5;
  out.connect(ctx.destination);
  const wave = ctx.createPeriodicWave(new Float32Array(24), Float32Array.from({ length: 24 }, (_, n) => (n ? 1 / n ** 0.9 : 0)));
  const strings = [0.75, 1, 1, 0.5];
  let index = 0;
  let next = ctx.currentTime + 0.05;

  const pluck = (hz: number, at: number) => {
    const osc = ctx.createOscillator();
    const filter = ctx.createBiquadFilter();
    const gain = ctx.createGain();
    osc.setPeriodicWave(wave);
    osc.frequency.value = hz;
    filter.type = 'lowpass';
    filter.Q.value = 6;
    filter.frequency.setValueAtTime(hz * 3, at);
    filter.frequency.exponentialRampToValueAtTime(hz * 12, at + 0.7);
    filter.frequency.exponentialRampToValueAtTime(hz * 4, at + 3);
    gain.gain.setValueAtTime(0, at);
    gain.gain.linearRampToValueAtTime(0.12, at + 0.04);
    gain.gain.exponentialRampToValueAtTime(0.001, at + 3.4);
    osc.connect(filter).connect(gain).connect(out);
    osc.start(at);
    osc.stop(at + 3.5);
  };
  const timer = setInterval(() => {
    while (next < ctx.currentTime + 0.3) {
      pluck(saHz * strings[index++ % 4], next);
      next += 0.8;
    }
  }, 100);

  return {
    setLevel: (level: number) => out.gain.setTargetAtTime(level, ctx.currentTime, 0.08),
    stop() {
      clearInterval(timer);
      out.gain.setTargetAtTime(0, ctx.currentTime, 0.08);
      setTimeout(() => out.disconnect(), 500);
    },
  };
}
