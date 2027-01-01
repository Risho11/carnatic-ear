/** One cycle, beat by beat, as counted by hand. */
export type Kriya = 'clap' | 'wave' | 'little' | 'ring' | 'middle' | 'rest';
export interface Tala { id: string; name: string; beats: Kriya[] }

export const TALAS: Tala[] = [
  { id: 'adi', name: 'Adi (8)', beats: ['clap', 'little', 'ring', 'middle', 'clap', 'wave', 'clap', 'wave'] },
  { id: 'rupaka', name: 'Rupaka (6)', beats: ['clap', 'wave', 'clap', 'little', 'ring', 'middle'] },
  { id: 'misra-chapu', name: 'Misra chapu (7)', beats: ['clap', 'rest', 'rest', 'clap', 'rest', 'clap', 'rest'] },
  { id: 'khanda-chapu', name: 'Khanda chapu (5)', beats: ['clap', 'rest', 'clap', 'rest', 'rest'] },
];

export const KRIYA_LABEL: Record<Kriya, string> = { clap: 'clap', wave: 'wave', little: 'little', ring: 'ring', middle: 'middle', rest: '·' };

/** Where `elapsed` seconds falls; negative elapsed is the count-in before the first sam. */
export function beatAt(tala: Tala, beatSeconds: number, elapsed: number) {
  const n = Math.floor(elapsed / beatSeconds);
  const length = tala.beats.length;
  return { count: n, beat: ((n % length) + length) % length };
}
