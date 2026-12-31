import type { Raga, SwaraId } from './types';
import { POSITIONS } from './tuning';

const NAMES = ('Kanakangi,Ratnangi,Ganamurti,Vanaspati,Manavati,Tanarupi,Senavati,Hanumatodi,Dhenuka,Natakapriya,Kokilapriya,Rupavati,' +
  'Gayakapriya,Vakulabharanam,Mayamalavagowla,Chakravakam,Suryakantam,Hatakambari,Jhankaradhvani,Natabhairavi,Keeravani,Kharaharapriya,Gourimanohari,Varunapriya,' +
  'Mararanjani,Charukesi,Sarasangi,Harikambhoji,Dheerasankarabharanam,Naganandini,Yagapriya,Ragavardhini,Gangeyabhushani,Vagadheeswari,Shulini,Chalanata,' +
  'Salagam,Jalarnavam,Jhalavarali,Navaneetam,Pavani,Raghupriya,Gavambhodi,Bhavapriya,Shubhapantuvarali,Shadvidamargini,Suvarnangi,Divyamani,' +
  'Dhavalambari,Namanarayani,Kamavardhini,Ramapriya,Gamanashrama,Vishwambari,Shamalangi,Shanmukhapriya,Simhendramadhyamam,Hemavati,Dharmavati,Neetimati,' +
  'Kantamani,Rishabhapriya,Latangi,Vachaspati,Mechakalyani,Chitrambari,Sucharitra,Jyotiswarupini,Dhatuvardhani,Nasikabhushani,Kosalam,Rasikapriya').split(',');

// Katapayadi order: the six R–G and six D–N pairs.
const RG: [SwaraId, SwaraId][] = [['R1','G1'],['R1','G2'],['R1','G3'],['R2','G2'],['R2','G3'],['R3','G3']];
const DN: [SwaraId, SwaraId][] = [['D1','N1'],['D1','N2'],['D1','N3'],['D2','N2'],['D2','N3'],['D3','N3']];

export function melakarta(n: number): Raga {
  if (!Number.isInteger(n) || n < 1 || n > 72) throw new Error(`No melakarta ${n}`);
  const i = (n - 1) % 36;
  const scale = ['S', ...RG[Math.floor(i / 6)], n <= 36 ? 'M1' : 'M2', 'P', ...DN[i % 6], "S'"];
  return {
    id: `mela-${n}`, name: `${n}. ${NAMES[n - 1]}`, melakarta: n,
    arohanam: scale, avarohanam: [...scale].reverse(),
    jeevaSwaras: [], nyasaSwaras: [], gamakaProfile: {}, prayogas: [],
  };
}

/** Every pitch position, for exercises that are not tied to a raga. */
export const CHROMATIC: Raga = {
  id: 'chromatic', name: 'All swaras', melakarta: 0,
  arohanam: [...POSITIONS, "S'"], avarohanam: ["S'", ...[...POSITIONS].reverse()],
  jeevaSwaras: [], nyasaSwaras: [], gamakaProfile: {}, prayogas: [],
};
