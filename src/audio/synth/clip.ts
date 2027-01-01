import { audioContext } from '../context';

/** Plays part of a recorded clip. Returns a stop function. */
export function playClip(audio: Blob, offset: number, seconds: number, onEnd?: () => void) {
  const ctx = audioContext();
  let source: AudioBufferSourceNode | undefined;
  let stopped = false;
  void audio.arrayBuffer().then((data) => ctx.decodeAudioData(data)).then((buffer) => {
    if (stopped) return;
    source = ctx.createBufferSource();
    source.buffer = buffer;
    source.connect(ctx.destination);
    source.onended = () => { if (!stopped) onEnd?.(); };
    source.start(0, offset, seconds);
  }).catch(() => onEnd?.());
  return () => { stopped = true; source?.stop(); };
}
