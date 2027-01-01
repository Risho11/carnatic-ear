import { label, ragaSwaras, type Note, type Raga, type SwaraId } from '../../theory';

export interface Stage { text: string; note: Note }

/** The usual unfolding of an aalap: settle on Sa, dip low, rise step by step, reach the top, come home. */
export function guideStages(raga: Raga): Stage[] {
  const swaras = ragaSwaras(raga);
  const rests: SwaraId[] = raga.nyasaSwaras.length ? raga.nyasaSwaras : swaras.filter((s) => ['G1', 'G2', 'G3', 'P'].includes(s));
  const middle = swaras.filter((s) => s !== 'S' && rests.includes(s));
  const low: Note = { swara: swaras[swaras.length - 1], octave: -1 };
  return [
    { text: 'Settle on S', note: { swara: 'S', octave: 0 } },
    { text: `Dip below, down to ${label(low)}`, note: low },
    ...middle.map((swara) => ({ text: `Explore around ${swara}`, note: { swara, octave: 0 } })),
    { text: "Rise to the high S'", note: { swara: 'S' as const, octave: 1 } },
    { text: 'Come home to S', note: { swara: 'S', octave: 0 } },
  ];
}
