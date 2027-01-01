import { useEffect, useState } from 'react';
import { audioContext } from '../audio/context';
import { KRIYA_LABEL, TALAS, beatAt, type Tala } from '../theory/tala';

export interface TalaSettings { talaId: string; bpm: number; onTala: (id: string) => void; onBpm: (bpm: number) => void }

export function TalaControls({ talaId, bpm, onTala, onBpm, allowOff = false, disabled = false }: TalaSettings & { allowOff?: boolean; disabled?: boolean }) {
  return (
    <div className="grid grid-cols-[auto_1fr] gap-2">
      <select className="rounded-card bg-surface px-3" aria-label="Thalam" value={talaId} disabled={disabled} onChange={(e) => onTala(e.target.value)}>
        {allowOff && <option value="off">No thalam</option>}
        {TALAS.map((t) => <option key={t.id} value={t.id}>{t.name}</option>)}
      </select>
      <label className="flex min-w-0 items-center gap-2 rounded-card bg-surface px-3">
        <span className="w-16 shrink-0 text-sm tabular-nums">{bpm} bpm</span>
        <input type="range" min={50} max={130} step={5} value={bpm} disabled={disabled || talaId === 'off'} onChange={(e) => onBpm(+e.target.value)}
          aria-label="Tempo" className="h-touch min-w-0 flex-1 accent-saffron" />
      </label>
    </div>
  );
}

/** The hand count, lit beat by beat. `start` is the first sam on the audio clock, or null when stopped. */
export function TalaBar({ tala, beatSeconds, start, countIn = 0 }: { tala: Tala; beatSeconds: number; start: number | null; countIn?: number }) {
  const [elapsed, setElapsed] = useState<number | null>(null);
  useEffect(() => {
    if (start === null) return setElapsed(null);
    let raf = 0;
    const tick = () => { raf = requestAnimationFrame(tick); setElapsed(audioContext().currentTime - start); };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [start]);

  const now = elapsed === null || elapsed < 0 ? null : beatAt(tala, beatSeconds, elapsed);
  const left = now && now.count < countIn ? countIn - now.count : 0;
  return (
    <div className="relative" data-testid="tala">
      {/* One tiny bar per beat: sam, claps, finger counts and waves each have their own colour. */}
      <ol className="flex h-3 items-center justify-center gap-1.5" aria-label={`${tala.name} beats`}>
        {tala.beats.map((kriya, i) => (
          <li key={i} aria-label={`${i + 1} ${KRIYA_LABEL[kriya]}`} aria-current={now?.beat === i ? 'step' : undefined}
            className={`w-5 rounded-full ${i === 0 ? 'bg-voice' : kriya === 'clap' ? 'bg-saffron' : kriya === 'wave' ? 'bg-clay' : kriya === 'rest' ? 'bg-slate' : 'bg-pillar'} ${now?.beat === i ? 'h-3' : 'h-1 opacity-50'}`} />
        ))}
      </ol>
      {left > 0 && <div className="pointer-events-none absolute inset-x-0 -top-16 text-center font-display text-5xl text-voice" aria-live="assertive">{left}</div>}
    </div>
  );
}
