import { useEffect, useRef, useState } from 'react';
import { KATTAIS, RAGAS, melakarta } from '../theory';
import { RagaInfo } from './RagaInfo';

const box = 'w-full rounded-card bg-surface px-3 text-base';
const MELAKARTAS = Array.from({ length: 72 }, (_, i) => melakarta(i + 1));

export function RagaSelect(p: { ragaId: string; onRaga: (id: string) => void }) {
  const [info, setInfo] = useState(false);
  return (
    <div className="grid grid-cols-[1fr_auto] gap-2">
      <select className={box} value={p.ragaId} onChange={(e) => p.onRaga(e.target.value)} aria-label="Raga">
        <optgroup label="Ragas">{RAGAS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>
        <optgroup label="Melakartas">{MELAKARTAS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>
      </select>
      <button type="button" className="w-12 rounded-card bg-surface text-xl text-saffron" aria-label="About this raga" onClick={() => setInfo(true)}>ⓘ</button>
      {info && <RagaInfo raga={[...RAGAS, ...MELAKARTAS].find((r) => r.id === p.ragaId)!} onClose={() => setInfo(false)} />}
    </div>
  );
}

export function KattaiSlider({ kattai, onKattai }: { kattai: number; onKattai: (k: number) => void }) {
  const [draft, setDraft] = useState(kattai);
  const ref = useRef<HTMLInputElement>(null);
  const commit = useRef(onKattai);
  commit.current = onKattai;
  useEffect(() => setDraft(kattai), [kattai]);
  // The native change event fires on release, so dragging does not restart the drone at every step.
  useEffect(() => {
    const input = ref.current!;
    const done = () => commit.current(+input.value);
    input.addEventListener('change', done);
    return () => input.removeEventListener('change', done);
  }, []);
  const k = KATTAIS[draft];
  return (
    <label className="flex min-h-touch min-w-0 items-center gap-3 rounded-card bg-surface px-3">
      <span className="w-28 shrink-0 tabular-nums">Kattai {k.label} <span className="text-muted">{k.western}</span></span>
      <input ref={ref} type="range" min={0} max={KATTAIS.length - 1} step={1} value={draft} onChange={(e) => setDraft(+e.target.value)}
        aria-label="Shruti" aria-valuetext={`Kattai ${k.label}, ${k.western}`} className="h-touch min-w-0 flex-1 accent-saffron" />
    </label>
  );
}

export function Pickers(p: { kattai: number; ragaId: string; onKattai: (k: number) => void; onRaga: (id: string) => void }) {
  return (
    <div className="flex flex-col gap-2">
      <RagaSelect ragaId={p.ragaId} onRaga={p.onRaga} />
      <KattaiSlider kattai={p.kattai} onKattai={p.onKattai} />
    </div>
  );
}
