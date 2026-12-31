import { KATTAIS, RAGAS, melakarta } from '../theory';

const box = 'w-full rounded-card bg-surface px-3 text-base';
const MELAKARTAS = Array.from({ length: 72 }, (_, i) => melakarta(i + 1));

export function Pickers(p: { kattai: number; ragaId: string; onKattai: (k: number) => void; onRaga: (id: string) => void }) {
  return (
    <div className="grid grid-cols-[2fr_3fr] gap-2">
      <select className={box} value={p.kattai} onChange={(e) => p.onKattai(+e.target.value)} aria-label="Shruti">
        {KATTAIS.map((k, i) => <option key={k.label} value={i}>Kattai {k.label} ({k.western})</option>)}
      </select>
      <select className={box} value={p.ragaId} onChange={(e) => p.onRaga(e.target.value)} aria-label="Raga">
        <optgroup label="Ragas">{RAGAS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>
        <optgroup label="Melakartas">{MELAKARTAS.map((r) => <option key={r.id} value={r.id}>{r.name}</option>)}</optgroup>
      </select>
    </div>
  );
}
