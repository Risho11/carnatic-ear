const KEY = 'carnatic-ear:flappy-best';
type Store = () => Pick<Storage, 'getItem' | 'setItem'>;
const browser: Store = () => localStorage;

// Storage can be blocked (private mode, sandboxed frames); the game then just forgets.
export function loadBest(store: Store = browser): number {
  try {
    const n = Number(store().getItem(KEY));
    return Number.isFinite(n) && n > 0 ? n : 0;
  } catch {
    return 0;
  }
}

export function saveBest(score: number, store: Store = browser): void {
  try {
    store().setItem(KEY, String(score));
  } catch {
    /* not persisted */
  }
}
