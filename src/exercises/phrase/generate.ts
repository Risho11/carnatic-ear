import { noteCents, parseNote, type Prayoga, type PrayogaNote, type Raga } from '../../theory';

/** A short new phrase that climbs by the arohanam, descends by the avarohanam and comes to rest. */
export function generatePhrase(raga: Raga, random = Math.random): Prayoga {
  const value = (t: string) => noteCents(parseNote(t), raga);
  const ascending = raga.arohanam, descending = raga.avarohanam;
  const pick = <T,>(list: T[]) => list[Math.floor(random() * list.length)];
  const rests = new Set<string>(raga.nyasaSwaras.length ? raga.nyasaSwaras : ['S', 'G2', 'G3', 'P']);
  const isRest = (t: string) => rests.has(parseNote(t).swara) || parseNote(t).swara === 'S';

  const walk = [pick(ascending.slice(0, -1).filter(isRest))];
  let up = true;
  const length = 5 + Math.floor(random() * 3);
  while (walk.length < 12) {
    const here = value(walk[walk.length - 1]);
    if (random() < 0.3) up = !up;
    let next = up ? ascending.find((t) => value(t) > here + 1) : descending.find((t) => value(t) < here - 1);
    if (!next) { up = !up; continue; }
    walk.push(next);
    if (walk.length >= length && isRest(next)) break;
  }
  const notes: PrayogaNote[] = walk.map((note, i) => {
    const last = i === walk.length - 1;
    // A swara's own movement comes out most of the time, and always where the phrase dwells.
    const own = raga.gamakaProfile[parseNote(note).swara]?.find((g) => g === 'kampita' || g === 'irakka');
    const beats = last ? 4 : own ? 2 : pick([1, 1, 2]);
    return { note, beats, gamaka: own && (beats > 1 || random() < 0.6) ? own : 'plain' };
  });
  return { id: notes.map((n) => n.note).join('-'), notes };
}
