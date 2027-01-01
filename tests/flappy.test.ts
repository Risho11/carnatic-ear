import { describe, expect, it } from 'vitest';
import { loadBest, saveBest } from '../src/exercises/flappy/best';
import {
  LIVES, activeGate, fold, newGame, notesFor, offsetFrom, onPitch, step, swaraCents, type GameState,
} from '../src/exercises/flappy/game';
import { POSITIONS } from '../src/theory';

const DT = 1 / 60;
const first = () => 0;

/** Runs until the first gate is judged or `seconds` pass. */
function fly(state: GameState, sing: (s: GameState) => number | null, seconds = 20) {
  const id = activeGate(state)!.id;
  for (let t = 0; t < seconds && activeGate(state)!.id === id; t += DT) state = step(state, sing(state), DT, first);
  return state;
}
const right = (s: GameState) => swaraCents(activeGate(s)!.swara);

describe('pitch', () => {
  it('counts any octave within 50 cents', () => {
    for (const octave of [-2400, -1200, 0, 1200]) {
      expect(onPitch(swaraCents('P') + octave + 45, 'P')).toBe(true);
      expect(onPitch(swaraCents('P') + octave - 55, 'P')).toBe(false);
    }
    expect(offsetFrom(1180, 'S')).toBeCloseTo(-20);
    expect(fold(1180)).toBeCloseTo(-20);
    expect(fold(swaraCents('N3') - 1200)).toBeCloseTo(swaraCents('N3'));
  });
});

describe('notes', () => {
  it('widens from an easy subset to all 12', () => {
    expect(notesFor(0)).toEqual(['S', 'G3', 'P']);
    expect(notesFor(5).length).toBe(5);
    expect(notesFor(15)).toEqual(POSITIONS);
  });
});

describe('flight', () => {
  it('passes on the right note, in another octave too', () => {
    for (const octave of [-1200, 0, 1200]) {
      const end = fly(newGame(first), (s) => right(s) + octave);
      expect([end.score, end.lives]).toEqual([1, LIVES]);
    }
  });
  it('costs a life on a wrong note', () => {
    const end = fly(newGame(first), (s) => right(s) + 100);
    expect([end.score, end.lives]).toEqual([0, LIVES - 1]);
  });
  it('waits through silence without crashing', () => {
    const end = fly(newGame(first), () => null, 60);
    expect([end.score, end.lives, end.over]).toEqual([0, LIVES, false]);
    expect(activeGate(end)!.x).toBeCloseTo(0);
    expect(end.waiting).toBe(0);
  });
  it('gives time to find the note at a waiting gate', () => {
    const waiting = fly(newGame(first), () => null, 10);
    let t = 0;
    const end = fly(waiting, (s) => ((t += DT) < 1.5 ? right(s) - 200 : right(s)));
    expect([end.score, end.lives]).toEqual([1, LIVES]);
    expect(fly(waiting, (s) => right(s) - 200).lives).toBe(LIVES - 1);
  });
  it('ignores a short blip', () => {
    let state = fly(newGame(first), () => null, 10);
    for (let t = 0; t < 0.2; t += DT) state = step(state, 700, DT, first);
    expect(state.lives).toBe(LIVES);
  });
  it('ends after three misses and then stays put', () => {
    let state = newGame(first);
    for (let i = 0; i < LIVES; i++) state = fly(state, (s) => right(s) + 100);
    expect(state.over).toBe(true);
    expect(step(state, 0, DT)).toBe(state);
  });
  it('keeps the bird where it was during silence', () => {
    let state = newGame(first);
    for (let i = 0; i < 60; i++) state = step(state, 702, DT, first);
    const height = state.bird;
    expect(step(state, null, DT, first).bird).toBe(height);
    expect(height).toBeCloseTo(702, 0);
  });
});

describe('best score', () => {
  it('survives blocked or junk storage', () => {
    const blocked = () => { throw new Error('denied'); };
    expect(loadBest(blocked)).toBe(0);
    expect(() => saveBest(3, blocked)).not.toThrow();
    expect(loadBest(() => ({ getItem: () => 'nope', setItem: () => {} }))).toBe(0);
  });
});
