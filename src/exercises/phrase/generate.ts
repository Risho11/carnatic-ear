import type { Tala } from '../../theory';
import { noteCents, parseNote, type Prayoga, type PrayogaNote, type Raga } from '../../theory';

/** Splits a cycle into note lengths in beats: mostly one swara a beat, sometimes a two-beat karvai. */
function rhythm(beats: number, random: () => number): number[] {
  const out: number[] = [];
  for (let left = beats; left > 0; left -= out[out.length - 1]) out.push(left >= 2 && random() < 0.15 ? 2 : 1);
  return out;
}

/**
 * A new phrase that fills one thalam cycle exactly and lands on the next sam. It climbs by the
 * arohanam and descends by the avarohanam. `beats` in the result are beats of the thalam at 1st speed.
 */
export function generatePhrase(raga: Raga, cycleBeats = 8, random = Math.random): Prayoga {
  const value = (t: string) => noteCents(parseNote(t), raga);
  const ascending = raga.arohanam, descending = raga.avarohanam;
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const rests = new Set<string>(['S', ...(raga.nyasaSwaras.length ? raga.nyasaSwaras : ['G2', 'G3', 'P'])]);
  const isRest = (t: string) => rests.has(parseNote(t).swara);
  const lengths = rhythm(cycleBeats, random);

  let walk: string[] = [];
  // Wander until the note that falls on sam is one the raga can rest on.
  for (let attempt = 0; attempt < 200 && !(walk.length && isRest(walk[walk.length - 1])); attempt++) {
    walk = [pick(ascending.slice(0, -1).filter(isRest))];
    let up = true;
    while (walk.length < lengths.length + 1) {
      const here = value(walk[walk.length - 1]);
      if (random() < 0.3) up = !up;
      const next = up ? ascending.find((t) => value(t) > here + 1) : descending.find((t) => value(t) < here - 1);
      if (next) walk.push(next); else up = !up;
    }
  }

  const notes: PrayogaNote[] = walk.map((note, i) => {
    const beats = i === lengths.length ? 2 : lengths[i];
    // A swara's own movement comes out most of the time, and always where the phrase dwells.
    const own = raga.gamakaProfile[parseNote(note).swara]?.find((g) => g === 'kampita' || g === 'irakka');
    return { note, beats, gamaka: own && (beats > 1 || random() < 0.6) ? own : 'plain' };
  });
  return { id: notes.map((n) => n.note + n.beats).join('-'), notes };
}

/** 1st, 2nd and 3rd speed: one, two and four times as many notes to the beat. */
export const SPEEDS = [1, 2, 4];

/**
 * The same phrase at a higher speed, repeated so it still fills the cycle and lands on sam.
 * `unit` is the seconds one of its 1st-speed beats then lasts. Above 1st speed every note is plain,
 * since full swings squeezed into that time sound like shaking.
 */
export function atSpeed(phrase: Prayoga, speed: number, beat: number): { phrase: Prayoga; unit: number } {
  const unit = beat / speed;
  const body = phrase.notes.slice(0, -1), landing = phrase.notes[phrase.notes.length - 1];
  const notes = [...Array.from({ length: speed }, () => body).flat(), { ...landing, beats: landing.beats * speed }]
    .map((n): PrayogaNote => (n.gamaka === 'kampita' && (speed > 1 || n.beats * unit < 0.3) ? { ...n, gamaka: 'plain' } : n));
  return { phrase: { ...phrase, notes }, unit };
}

/**
 * The phrase written the usual way: one letter per swara (1, 2 or 4 to a beat by speed), a comma
 * where a note is held, split at each clap of the thalam. The last entry lands on the next sam.
 */
export function notation(phrase: Prayoga, tala: Tala, speed = 1): string[] {
  const letter = (text: string) => text.replace(/[123]/, '');
  const once = phrase.notes.slice(0, -1).flatMap((n) => [letter(n.note), ...Array<string>(n.beats - 1).fill(',')]);
  const units = Array.from({ length: speed }, () => once).flat();
  const groups: string[][] = [];
  tala.beats.forEach((kriya, i) => {
    if (kriya === 'clap') groups.push([]);
    groups[groups.length - 1].push(units.slice(i * speed, (i + 1) * speed).join(' '));
  });
  const between = speed === 1 ? ' ' : '\u2003';
  return [...groups.map((g) => g.join(between)), letter(phrase.notes[phrase.notes.length - 1].note)];
}
