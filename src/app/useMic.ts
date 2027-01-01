import { useCallback, useEffect, useRef, useState } from 'react';
import { startMic, type Mic } from '../audio/capture/mic';
import type { PitchFrame } from '../audio/pitch/types';

export function useMic(onFrame: (frame: PitchFrame) => void) {
  const [on, setOn] = useState(false);
  const [error, setError] = useState('');
  const mic = useRef<Mic | null>(null);
  const pending = useRef<Promise<boolean> | null>(null);
  const handler = useRef(onFrame);
  handler.current = onFrame;
  const gone = useRef(false);

  const start = useCallback(() => {
    if (mic.current) return Promise.resolve(true);
    pending.current ??= startMic((f) => handler.current(f))
      .then((s) => {
        // Permission can be granted after the screen has been left.
        if (gone.current) { s.stop(); return false; }
        mic.current = s; setOn(true); setError(''); return true;
      })
      .catch(() => { setError('No microphone. Allow mic access for this page, then try again.'); return false; })
      .finally(() => { pending.current = null; });
    return pending.current;
  }, []);
  const end = useCallback(() => { mic.current?.stop(); mic.current = null; setOn(false); }, []);
  const record = useCallback(() => mic.current!.record(), []);
  useEffect(() => { gone.current = false; return () => { gone.current = true; end(); }; }, [end]);

  return { on, error, start, stop: end, record };
}
