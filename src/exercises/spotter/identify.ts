import type { SwaraId } from '../../theory';

export type Misses = Partial<Record<SwaraId, number>>;

/** Picks the next mystery swara; ones you have missed come up more often. */
export function pickSwara(pool: SwaraId[], misses: Misses, previous?: SwaraId, random = Math.random): SwaraId {
  const choices = pool.filter((s) => s !== previous);
  const weights = choices.map((s) => 1 + 2 * (misses[s] ?? 0));
  let r = random() * weights.reduce((a, b) => a + b, 0);
  return choices.find((_, i) => (r -= weights[i]) < 0) ?? choices[choices.length - 1];
}
