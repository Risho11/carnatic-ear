import { audioContext } from '../context';
import PitchWorker from '../pitch/pitch.worker?worker&inline';
import { createSmoother } from '../pitch/smoother';
import type { PitchFrame } from '../pitch/types';

const WORKLET = `
registerProcessor('framer', class extends AudioWorkletProcessor {
  buf = new Float32Array(2048); filled = 0;
  process(inputs) {
    const input = inputs[0][0];
    if (!input) return true;
    this.buf.copyWithin(0, input.length);
    this.buf.set(input, this.buf.length - input.length);
    this.filled += input.length;
    if (this.filled >= 1024) { this.filled = 0; this.port.postMessage(this.buf.slice()); }
    return true;
  }
});`;

export interface Mic {
  stop(): void;
  /** Starts capturing audio; call the returned function to finish and get the clip. */
  record(): () => Promise<Blob>;
}

export async function startMic(onFrame: (frame: PitchFrame) => void): Promise<Mic> {
  const ctx = audioContext();
  // Browser voice processing distorts pitch and swallows sustained notes, so it stays off.
  const stream = await navigator.mediaDevices.getUserMedia({
    audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false },
  });
  const url = URL.createObjectURL(new Blob([WORKLET], { type: 'application/javascript' }));
  let worker: Worker | undefined;
  try {
    // Opened as a local file, Chrome refuses blob: worklets but accepts data: ones.
    await ctx.audioWorklet.addModule(url)
      .catch(() => ctx.audioWorklet.addModule(`data:application/javascript,${encodeURIComponent(WORKLET)}`))
      .catch((e) => { if (!String(e).includes('already registered')) throw e; });
    worker = new PitchWorker();
    const smooth = createSmoother();
    worker.onmessage = (e: MessageEvent<PitchFrame>) => onFrame({ ...e.data, hz: smooth(e.data.hz) });
    const source = ctx.createMediaStreamSource(stream);
    const framer = new AudioWorkletNode(ctx, 'framer');
    framer.port.onmessage = (e: MessageEvent<Float32Array>) =>
      worker!.postMessage({ samples: e.data, sampleRate: ctx.sampleRate, time: ctx.currentTime }, [e.data.buffer]);
    source.connect(framer);
    framer.connect(ctx.destination); // outputs silence; keeps the node processing
    return {
      stop() {
        source.disconnect();
        framer.disconnect();
        stream.getTracks().forEach((t) => t.stop());
        worker!.terminate();
      },
      record() {
        const recorder = new MediaRecorder(stream);
        const parts: Blob[] = [];
        recorder.ondataavailable = (e) => parts.push(e.data);
        recorder.start();
        return () => new Promise<Blob>((resolve) => {
          recorder.onstop = () => resolve(new Blob(parts, { type: recorder.mimeType }));
          recorder.stop();
        });
      },
    };
  } catch (error) {
    stream.getTracks().forEach((t) => t.stop());
    worker?.terminate();
    throw error;
  } finally {
    URL.revokeObjectURL(url);
  }
}
