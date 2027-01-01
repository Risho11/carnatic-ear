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
 * arohanam and descends by the avarohanam. `beats` in the result are beats of the thalam.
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

/**
 * A fresh phrase for one cycle at 1st speed (one swara a beat) or 2nd speed (two a beat). The
 * faster one has twice the swaras rather than a repeat, all plain so they do not shake. `unit`
 * is the seconds one of its beat-counts lasts.
 */
export function phraseAtSpeed(raga: Raga, tala: Tala, speed: number, random = Math.random): Prayoga {
  const phrase = generatePhrase(raga, tala.beats.length * speed, random);
  if (speed === 1) return phrase;
  const last = phrase.notes.length - 1;
  return {
    ...phrase,
    // The landing note keeps its two beats.
    notes: phrase.notes.map((n, i) => ({ ...n, gamaka: 'plain', beats: i === last ? n.beats * speed : n.beats })),
  };
}

/**
 * The phrase written the usual way: one letter per swara (`speed` of them to a beat), a comma
 * where a note is held, split at each clap of the thalam. The last entry lands on the next sam.
 */
export function notation(phrase: Prayoga, tala: Tala, speed = 1): string[] {
  const letter = (text: string) => text.replace(/[123]/, '');
  const units = phrase.notes.slice(0, -1).flatMap((n) => [letter(n.note), ...Array<string>(n.beats - 1).fill(',')]);
  const groups: string[][] = [];
  tala.beats.forEach((kriya, i) => {
    if (kriya === 'clap') groups.push([]);
    groups[groups.length - 1].push(units.slice(i * speed, (i + 1) * speed).join(' '));
  });
  const between = speed === 1 ? ' ' : '\u2003';
  return [...groups.map((g) => g.join(between)), letter(phrase.notes[phrase.notes.length - 1].note)];
}
