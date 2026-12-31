import { createYin } from './yin';

const detector = createYin();
self.onmessage = (e: MessageEvent<{ samples: Float32Array; sampleRate: number; time: number }>) => {
  const { samples, sampleRate, time } = e.data;
  const result = detector.detect(samples, sampleRate);
  self.postMessage({ time, hz: result?.hz ?? null, clarity: result?.clarity ?? 0 });
};
