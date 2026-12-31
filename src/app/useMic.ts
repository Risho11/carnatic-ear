import { useCallback, useEffect, useRef, useState } from 'react';
import { startMic } from '../audio/capture/mic';
import type { PitchFrame } from '../audio/pitch/types';

export function useMic(onFrame: (frame: PitchFrame) => void) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState('');
  const stop = useRef<(() => void) | null>(null);
  const pending = useRef<Promise<boolean> | null>(null);
  const handler = useRef(onFrame);
  handler.current = onFrame;

  const start = useCallback(() => {
    if (stop.current) return Promise.resolve(true);
    pending.current ??= startMic((f) => handler.current(f))
      .then((s) => { stop.current = s; setOn(true); setError(''); return true; })
      .catch(() => { setError('No microphone. Allow mic access for this page, then try again.'); return false; })
      .finally(() => { pending.current = null; });
    return pending.current;
  }, []);
  const end = useCallback(() => { stop.current?.(); stop.current = null; setOn(false); }, []);
  useEffect(() => end, [end]);

  return { on, error, start, stop: end };
}
