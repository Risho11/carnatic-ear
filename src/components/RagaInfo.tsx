import { positionName, ragaSwaras, type GamakaTag, type Raga } from '../theory';
import { Button } from './ui';

const GAMAKA: Record<GamakaTag, string> = {
  plain: 'held still',
  kampita: 'shaken (a quick oscillation)',
  jaru: 'slid into',
  irakka: 'stooping: slides down from above and leans lower',
  nokku: 'touched from the note above',
  sphurita: 'flicked from the note below',
};

export function RagaInfo({ raga, onClose }: { raga: Raga; onClose: () => void }) {
  const row = (title: string, text: string) => (
    <div><dt className="text-sm text-muted">{title}</dt><dd className="font-display text-xl">{text}</dd></div>
  );
  const hasNotes = Object.keys(raga.gamakaProfile).length > 0;
  return (
    <div className="fixed inset-0 z-20 overflow-y-auto bg-bg p-4" role="dialog" aria-modal="true" aria-label={`About ${raga.name}`}>
      <div className="mx-auto flex max-w-md flex-col gap-4">
        <h2 className="text-center font-display text-3xl text-saffron">{raga.name}</h2>
        <dl className="flex flex-col gap-3 rounded-card bg-surface p-4">
          {row('Arohanam (going up)', raga.arohanam.join(' '))}
          {row('Avarohanam (coming down)', raga.avarohanam.join(' '))}
          {row('Parent', `Melakarta ${raga.melakarta}`)}
          {raga.jeevaSwaras.length > 0 && row('Jeeva swaras (give the raga its life)', raga.jeevaSwaras.join(' '))}
          {raga.nyasaSwaras.length > 0 && row('Nyasa swaras (rest and land here)', raga.nyasaSwaras.join(' '))}
        </dl>
        <section className="rounded-card bg-surface p-4">
          <h3 className="mb-2 text-saffron">How each swara moves</h3>
          {hasNotes ? (
            <ul className="flex flex-col gap-1">
              {ragaSwaras(raga).map((s) => <li key={s}><span className="inline-block w-12 font-display text-xl">{s}</span>{raga.movement?.[s] ?? (raga.gamakaProfile[s] ?? ['plain']).map((t) => GAMAKA[t]).join(', or ')}</li>)}
            </ul>
          ) : <p className="text-muted">No gamaka notes for this one yet.</p>}
          {hasNotes && (
            <p className="mt-3 text-sm text-muted">
              {raga.id === 'mayamalavagowla' ? 'From M. Schachter, Music Theory Online 21.4 (2015).' : 'Measured from varnams in the CompMusic Carnatic Varnam dataset (Koduri et al., 2014).'} Still to be checked by a teacher's ear.
            </p>
          )}
        </section>
        <section className="rounded-card bg-surface p-4">
          <h3 className="mb-2 text-saffron">Reading the screen</h3>
          <ul className="flex flex-col gap-1 text-sm">
            <li>S' is the high octave, .D is the low one.</li>
            <li>R1, R2, R3 are lower to higher forms of Ri (same idea for G, M, D, N).</li>
            <li>Same pitch, two names: {(['R2', 'R3', 'D2', 'D3'] as const).map(positionName).join(', ')}.</li>
            <li>Bright thick line: Sa or a jeeva swara.</li>
            <li>Wavy line: a swara that is oscillated or stoops.</li>
            <li>Small square by a name: a resting swara.</li>
          </ul>
        </section>
        <Button tone="primary" onClick={onClose}>Close</Button>
      </div>
    </div>
  );
}
