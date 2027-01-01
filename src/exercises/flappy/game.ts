// Sing Flight: rules only, no React, Web Audio or canvas.
import { POSITIONS, RATIOS, ratioToCents, type SwaraId } from '../../theory';
import { pickSwara } from '../spotter/identify';

export const TOLERANCE = 50; // cents either side of the swara
export const LIVES = 3;
/** Seconds on pitch needed to fly through. */
export const HOLD = 0.2;
/** How much faster the gate rushes in once you are holding its swara. */
export const RUSH = 3;
/** Seconds of singing that counts as a real attempt, not a blip or a breath. */
export const ATTEMPT = 0.5;
/** Seconds of off-pitch singing allowed at a gate that waited for you. */
export const SEARCH = 2;
/** Distance between gates; 1 is the distance from the right edge to the bird. */
export const SPACING = 0.9;

const STAGES: { from: number; notes: SwaraId[] }[] = [
  { from: 0, notes: ['S', 'G3', 'P'] },
  { from: 5, notes: ['S', 'R2', 'G3', 'P', 'D2'] },
  { from: 10, notes: ['S', 'R2', 'G3', 'M1', 'P', 'D2', 'N3'] },
  { from: 15, notes: POSITIONS },
];

/** Starts with three easy swaras and widens to all 12 pitches as the score rises. */
export const notesFor = (score: number): SwaraId[] => STAGES.filter((s) => score >= s.from).at(-1)!.notes;

export const swaraCents = (swara: SwaraId) => ratioToCents(RATIOS[swara]);

/** Folds any octave into one, cut midway between N3 and the upper Sa so neither end jumps. */
const FLOOR = -56;
export const fold = (cents: number) => ((((cents - FLOOR) % 1200) + 1200) % 1200) + FLOOR;

/** Signed distance from the swara in the nearest octave; negative means flat. */
export const offsetFrom = (cents: number, swara: SwaraId) =>
  ((((cents - swaraCents(swara) + 600) % 1200) + 1200) % 1200) - 600;

export const onPitch = (cents: number, swara: SwaraId) => Math.abs(offsetFrom(cents, swara)) <= TOLERANCE;

/** Seconds a gate takes to travel one unit; quicker as you go. */
export const travelSeconds = (score: number) => Math.max(1.6, 2.6 - score * 0.06);

export interface Gate { id: number; swara: SwaraId; x: number; result?: 'pass' | 'miss' }

export interface GameState {
  score: number;
  lives: number;
  over: boolean;
  /** Bird height in folded cents. It stays put through silence. */
  bird: number;
  gates: Gate[];
  hold: number;
  sang: number;
  /** null while gates move; otherwise off-pitch seconds sung at the waiting gate. */
  waiting: number | null;
}

type Random = () => number;

function spawn(gates: Gate[], score: number, random: Random): Gate {
  const last = gates.at(-1);
  return {
    id: (last?.id ?? 0) + 1,
    swara: pickSwara(notesFor(score), {}, last?.swara, random),
    x: last ? last.x + SPACING : 1.1,
  };
}

export function newGame(random: Random = Math.random): GameState {
  const first = spawn([], 0, random);
  return { score: 0, lives: LIVES, over: false, bird: 0, gates: [first], hold: 0, sang: 0, waiting: null };
}

export const activeGate = (state: GameState) => state.gates.find((g) => !g.result);

/** Advances by `dt` seconds. `cents` is the sung pitch relative to Sa, or null for silence. */
export function step(state: GameState, cents: number | null, dt: number, random: Random = Math.random): GameState {
  if (state.over) return state;
  let { bird, hold, sang, waiting, score, lives } = state;
  if (cents !== null) {
    const height = fold(cents);
    // Ease towards the voice, but jump when the octave fold wraps round.
    bird = Math.abs(height - bird) > 600 ? height : bird + (height - bird) * Math.min(1, dt * 14);
  }
  let gates = state.gates;
  const target = activeGate(state)!;
  const on = cents !== null && onPitch(cents, target.swara);
  hold = on ? Math.min(2 * HOLD, hold + dt) : Math.max(0, hold - dt);
  sang = cents !== null ? Math.min(1, sang + dt) : Math.max(0, sang - dt);

  if (waiting === null) {
    const move = (dt / travelSeconds(score)) * (on && hold >= HOLD ? RUSH : 1);
    // Never carry a gate past the bird before it has been judged.
    const shift = Math.min(move, Math.max(0, target.x));
    gates = gates.map((g) => ({ ...g, x: g.x - shift }));
  } else if (cents !== null && !on) {
    waiting += dt;
  }

  const arrived = activeGate({ ...state, gates })!;
  if (arrived.x <= 1e-9) {
    const result = hold >= HOLD ? 'pass'
      : waiting === null ? (sang >= ATTEMPT ? 'miss' : null)
      : waiting >= SEARCH ? 'miss' : null;
    if (result) {
      gates = gates.map((g) => (g.id === arrived.id ? { ...g, x: -1e-6, result } : g));
      if (result === 'pass') score++; else lives--;
      hold = sang = 0;
      waiting = null;
    } else {
      waiting ??= 0;
    }
  }

  gates = gates.filter((g) => g.x > -0.5);
  while (gates.at(-1)!.x < 1) gates = [...gates, spawn(gates, score, random)];
  return { ...state, bird, hold, sang, waiting, score, lives, gates, over: lives <= 0 };
}
