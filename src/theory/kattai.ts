/** Kattai 1 = C. Sa is placed in the octave C3–B3, which suits most voices. */
export const KATTAIS = ['1','1½','2','2½','3','4','4½','5','5½','6','6½','7'].map((label, semitone) => ({
  label, western: ['C','C#','D','D#','E','F','F#','G','G#','A','A#','B'][semitone],
  hz: 130.8128 * 2 ** (semitone / 12),
}));
