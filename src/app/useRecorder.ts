import { useEffect, useRef, useState } from 'react';
import { deleteRecording, loadRecordings, saveRecording } from '../adapters/recordingStore';
import { contourFromTrace, type Recording } from '../exercises/recordings';
import { audioContext } from '../audio/context';

const MAX_SECONDS = 15;
type Trace = { t: number; cents: number | null }[];

/** Records a reference phrase and keeps the saved ones. */
export function useRecorder(mic: { start(): Promise<boolean>; record(): () => Promise<Blob> }) {
  const [saved, setSaved] = useState<Recording[]>([]);
  const [recording, setRecording] = useState(false);
  const [message, setMessage] = useState('');
  const take = useRef<{ start: number; trace: Trace; finish: () => Promise<Blob>; meta: { ragaId: string; kattai: number }; timer: number; done: (r: Recording | null) => void } | null>(null);

  useEffect(() => { loadRecordings().then(setSaved).catch(() => setMessage('This browser cannot keep recordings.')); }, []);

  const stop = async (keep = true) => {
    const t = take.current;
    if (!t) return;
    take.current = null;
    window.clearTimeout(t.timer);
    setRecording(false);
    const audio = await t.finish();
    const result = keep ? contourFromTrace(t.trace) : null;
    if (!result) {
      if (keep) setMessage('I did not hear enough to save. Try again, a little louder.');
      return t.done(null);
    }
    const count = saved.filter((r) => r.ragaId === t.meta.ragaId).length;
    const next: Recording = { ...t.meta, ...result, audio, id: `${Date.now()}`, name: `My phrase ${count + 1}` };
    await saveRecording(next).catch(() => setMessage('Saved for now, but it will be gone if you reload.'));
    setSaved((all) => [...all, next]);
    t.done(next);
  };
  // The timer and unmount need the latest closure.
  const latest = useRef(stop);
  latest.current = stop;

  const start = async (meta: { ragaId: string; kattai: number }, done: (r: Recording | null) => void) => {
    setMessage('');
    if (!(await mic.start()) || take.current) return false;
    take.current = {
      start: audioContext().currentTime, trace: [], finish: mic.record(), meta, done,
      timer: window.setTimeout(() => void latest.current(), MAX_SECONDS * 1000),
    };
    setRecording(true);
    return true;
  };

  const push = (time: number, cents: number | null) => {
    if (take.current) take.current.trace.push({ t: time - take.current.start, cents });
  };

  const remove = async (id: string) => {
    await deleteRecording(id).catch(() => {});
    setSaved((all) => all.filter((r) => r.id !== id));
  };

  return { saved, recording, message, clearMessage: () => setMessage(''), start, stop, push, remove };
}
