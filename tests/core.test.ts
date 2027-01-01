import { describe, expect, it } from 'vitest';
import { createYin } from '../src/audio/pitch/yin';
import { pickSwara } from '../src/exercises/spotter/identify';
import { octaveShift, scoreAttempt } from '../src/exercises/spotter/scoring';
import { POSITIONS, RAGAS, RATIOS, holdContour, melakarta, nearestSwara, parseNote, ragaSwaras, renderContour } from '../src/theory';

const tone = (hz: number, sr = 48000) =>
  Float32Array.from({ length: 2048 }, (_, i) => 0.5 * Math.sin((2 * Math.PI * hz * i) / sr) + 0.25 * Math.sin((4 * Math.PI * hz * i) / sr));

describe('yin', () => {
  it.each([82.4, 130.81, 220, 440, 880])('finds %d Hz within 5 cents', (hz) => {
    const got = createYin().detect(tone(hz), 48000)!.hz;
    expect(Math.abs(1200 * Math.log2(got / hz))).toBeLessThan(5);
  });
  it('ignores silence', () => expect(createYin().detect(new Float32Array(2048), 48000)).toBeNull());
});

describe('theory', () => {
  it('shares pitches between enharmonic names', () => {
    expect(RATIOS.G1).toBe(RATIOS.R2);
    expect(RATIOS.G2).toBe(RATIOS.R3);
    expect(RATIOS.N1).toBe(RATIOS.D2);
    expect(RATIOS.N2).toBe(RATIOS.D3);
  });
  it('has 12 distinct positions and kampita that settles', () => {
    expect(new Set(POSITIONS.map((s) => RATIOS[s])).size).toBe(12);
    const c = renderContour({ id: 'k', notes: [{ note: 'G3', beats: 4, gamaka: 'kampita' }] }, RAGAS[0]);
    const late = c.points.filter((p) => p.t > 0.6);
    expect(late.every((p) => Math.abs(p.cents - 1200 * Math.log2(5 / 4)) < 0.01)).toBe(true);
  });
  it('builds melakartas', () => {
    expect(melakarta(1).arohanam).toEqual(['S', 'R1', 'G1', 'M1', 'P', 'D1', 'N1', "S'"]);
    for (const raga of RAGAS) expect(ragaSwaras(melakarta(raga.melakarta))).toEqual(expect.arrayContaining(ragaSwaras(raga)));
    const scales = Array.from({ length: 72 }, (_, i) => melakarta(i + 1).arohanam.join());
    expect(new Set(scales).size).toBe(72);
  });
  it('moves swaras the way the raga does', () => {
    const held = (raga: number, note: string) => renderContour({ id: note, notes: [{ note, beats: 5, gamaka: 'kampita' }] }, RAGAS[raga]).points.map((p) => p.cents - 1200 * Math.log2(RATIOS[note as 'G3']));
    expect(Math.max(...held(0, 'G3'))).toBeGreaterThan(200); // Mohanam Ga swings up
    expect(Math.min(...held(2, 'R1'))).toBeLessThan(-90); // Mayamalavagowla Ri leans down into Sa
    expect(Math.abs(held(0, 'G3').at(-1)!)).toBeLessThan(1); // and a held note settles
    expect(RAGAS[0].gamakaProfile.P).toEqual(['plain']); // and Pa is left alone
    // A note on its own, as in ear training, stays steady.
    expect(holdContour('G3', RAGAS[0]).points.every((p) => Math.abs(p.cents - 1200 * Math.log2(RATIOS.G3)) < 1)).toBe(true);
  });
  it('has valid seeded data', () => {
    for (const raga of RAGAS) {
      const swaras = ragaSwaras(raga);
      for (const s of [...raga.jeevaSwaras, ...raga.nyasaSwaras]) expect(swaras).toContain(s);
      for (const p of raga.prayogas) {
        for (const n of p.notes) expect(swaras).toContain(parseNote(n.note).swara);
        expect(renderContour(p, raga).points.every((pt) => Number.isFinite(pt.cents))).toBe(true);
      }
    }
  });
  it('finds the nearest swara across octaves', () => {
    const { note, offset } = nearestSwara(1210, RAGAS[0]);
    expect(note).toEqual({ swara: 'S', octave: 1 });
    expect(offset).toBeCloseTo(10);
  });
});

describe('spotter', () => {
  const target = holdContour('G3', RAGAS[0]);
  const sing = (cents: number) => Array.from({ length: 140 }, (_, i) => ({ t: i * 0.02, cents }));
  const g3 = target.points[0].cents;
  it('accepts the right swara in another octave', () => expect(scoreAttempt(sing(g3 - 1200), target)!.percent).toBeGreaterThan(90));
  it('rejects a neighbouring swara', () => expect(scoreAttempt(sing(g3 - 182), target)!.percent).toBe(0));
  it('reports too little singing', () => expect(scoreAttempt(sing(g3).slice(0, 5), target)).toBeNull());
  it('brings another octave next to the target', () => {
    expect(octaveShift(sing(g3 + 1200), g3)).toBe(1200);
    expect(octaveShift(sing(g3 - 1200), g3)).toBe(-1200);
    expect(octaveShift(sing(g3 + 40), g3)).toBe(0);
  });
  it('does not repeat the previous question', () => {
    for (let i = 0; i < 20; i++) expect(pickSwara(['S', 'G3'], {}, 'S')).toBe('G3');
  });
});
