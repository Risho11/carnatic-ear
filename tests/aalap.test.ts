import { describe, expect, it } from 'vitest';
import { guideStages } from '../src/exercises/aalap/guide';
import { judgeLanding } from '../src/exercises/aalap/landing';
import { TALAS, beatAt } from '../src/theory/tala';
import { createHoldDetector, transcribe } from '../src/exercises/aalap/transcribe';
import { SPEEDS, atSpeed, generatePhrase, notation } from '../src/exercises/phrase/generate';
import { RAGAS, melakarta, noteCents, parseNote, ragaSwaras } from '../src/theory';

const mohanam = RAGAS[0];
const STEP = 0.021;
/** Builds a trace from [seconds, cents | shape] pieces. */
function sing(...pieces: [number, number | null | ((t: number) => number)][]) {
  const out: { t: number; cents: number | null }[] = [];
  let t = 0;
  for (const [length, v] of pieces) {
    for (let local = 0; local < length; local += STEP, t += STEP) out.push({ t, cents: typeof v === 'function' ? v(local) : v });
  }
  return out;
}
const slide = (a: number, b: number, length: number) => (t: number) => a + ((b - a) * t) / length;

describe('transcribe', () => {
  it('lists held swaras and skips the slides between them', () => {
    const got = transcribe(sing([0.6, 0], [0.25, slide(0, 386, 0.25)], [0.6, 390], [0.2, null], [0.6, 702]), mohanam);
    expect(got.map((s) => s.name)).toEqual(['S', 'G3', 'P']);
  });
  it('names a shaken swara once and marks it', () => {
    const got = transcribe(sing([1.2, (t) => 386 - 90 * (1 - Math.cos(2 * Math.PI * 5 * t))]), mohanam);
    expect(got.map((s) => [s.name, s.shake])).toEqual([['G3', true]]);
  });
  it('does not force an outside note into the raga', () => {
    const got = transcribe(sing([0.7, 498]), mohanam);
    expect(got.map((s) => [s.name, s.inRaga])).toEqual([['M1', false]]);
  });
  it('hears nothing in silence', () => expect(transcribe(sing([1, null]), mohanam)).toEqual([]));
});

describe('aalap help', () => {
  it('blooms once per held swara', () => {
    const hold = createHoldDetector(mohanam);
    const blooms = sing([1, 386], [1, 702]).flatMap((p) => hold(p.t, p.cents) ?? []);
    expect(blooms.map((b) => [b.name, b.strong])).toEqual([['G3', true], ['P', true]]);
  });
  it('guides from Sa and back', () => {
    const stages = guideStages(mohanam);
    expect(stages[0].text).toBe('Settle on S');
    expect(stages.at(-1)!.text).toBe('Come home to S');
    expect(guideStages(melakarta(1)).length).toBeGreaterThan(3);
  });
});

describe('thalam', () => {
  it('counts the usual cycle lengths', () => {
    expect(TALAS.map((x) => x.beats.length)).toEqual([8, 6, 7, 5]);
    expect(beatAt(TALAS[0], 0.75, 6.1)).toEqual({ count: 8, beat: 0 });
  });
  it('accepts a held resting swara on sam, and nothing else', () => {
    expect(judgeLanding(sing([3, 386]), 2, 0.75, mohanam)).toBe(true);
    expect(judgeLanding(sing([3, 204]), 2, 0.75, mohanam)).toBe(false);
    expect(judgeLanding(sing([3, null]), 2, 0.75, mohanam)).toBeNull();
  });
});

describe('generated phrases', () => {
  it('stay in the raga, follow its scale and come to rest', () => {
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (const raga of [...RAGAS, melakarta(1), melakarta(72)]) {
      for (let i = 0; i < 30; i++) {
        const cycle = [8, 6, 7, 5][i % 4];
        const phrase = generatePhrase(raga, cycle, random).notes;
        // Everything before the landing note fills the cycle exactly, and longer notes start on a beat.
        let at = 0;
        for (const n of phrase.slice(0, -1)) { if (n.beats > 1) expect(at % 2).toBe(0); at += n.beats; }
        expect(at).toBe(cycle * 2);
        const notes = phrase.map((n) => parseNote(n.note));
        expect(['S', ...raga.nyasaSwaras, 'G2', 'G3', 'P']).toContain(notes.at(-1)!.swara);
        expect(notes.length).toBeGreaterThanOrEqual(4);
        for (const n of notes) expect(ragaSwaras(raga)).toContain(n.swara);
        for (let k = 1; k < notes.length; k++) expect(Math.abs(noteCents(notes[k], raga) - noteCents(notes[k - 1], raga))).toBeLessThan(450);
      }
    }
  });
});

describe('phrase speeds', () => {
  it('repeats the phrase to fill the same cycle at 2nd and 3rd speed', () => {
    const phrase = generatePhrase(RAGAS[0], 8);
    const seconds = (speed: number) => {
      const { phrase: p, unit } = atSpeed(phrase, speed, 0.375);
      return { all: p.notes.reduce((a, n) => a + n.beats * unit, 0), count: p.notes.length };
    };
    for (const speed of SPEEDS) {
      expect(seconds(speed).all).toBeCloseTo(seconds(1).all);
      expect(seconds(speed).count).toBe((phrase.notes.length - 1) * speed + 1);
      if (speed > 1) expect(atSpeed(phrase, speed, 0.375).phrase.notes.some((n) => n.gamaka === 'kampita')).toBe(false);
    }
  });
});

describe('phrase notation', () => {
  it('writes letters without variety numbers, barred by the thalam', () => {
    const phrase = { id: 'x', notes: [
      { note: 'S', beats: 2 }, { note: 'R2', beats: 1 }, { note: 'G3', beats: 1 }, { note: 'P', beats: 4 },
      { note: 'D2', beats: 4 }, { note: 'P', beats: 2 }, { note: 'G3', beats: 2 }, { note: "S'", beats: 4 },
    ] };
    const adi = { id: 'adi', name: 'Adi', beats: ['clap', 'little', 'ring', 'middle', 'clap', 'wave', 'clap', 'wave'] as const };
    expect(notation(phrase, { ...adi, beats: [...adi.beats] }).map((g) => g.replaceAll('\u2003', '  ')))
      .toEqual(['S ,  R G  P ,  , ,', 'D ,  , ,', 'P ,  G ,', "S'"]);
  });
});
