import type { PitchDetector } from './types';

/** YIN (de Cheveigné & Kawahara, 2002). */
export function createYin({ minHz = 60, maxHz = 1000, threshold = 0.15, minRms = 0.008 } = {}): PitchDetector {
  return {
    detect(x, sampleRate) {
      let energy = 0;
      for (const v of x) energy += v * v;
      if (Math.sqrt(energy / x.length) < minRms) return null;

      const tauMin = Math.floor(sampleRate / maxHz);
      const tauMax = Math.min(Math.ceil(sampleRate / minHz), x.length >> 1);
      const w = x.length - tauMax;
      const d = new Float32Array(tauMax + 1);
      d[0] = 1;
      let running = 0;
      for (let tau = 1; tau <= tauMax; tau++) {
        let sum = 0;
        for (let i = 0; i < w; i++) { const diff = x[i] - x[i + tau]; sum += diff * diff; }
        running += sum;
        d[tau] = running ? (sum * tau) / running : 1;
      }

      let tau = tauMin;
      while (tau < tauMax && d[tau] >= threshold) tau++;
      if (tau >= tauMax) return null;
      while (tau + 1 < tauMax && d[tau + 1] < d[tau]) tau++;

      const a = d[tau - 1], b = d[tau], c = d[tau + 1];
      const denom = a - 2 * b + c;
      const refined = tau + (denom ? (a - c) / (2 * denom) : 0);
      return { hz: sampleRate / refined, clarity: 1 - b };
    },
  };
}
