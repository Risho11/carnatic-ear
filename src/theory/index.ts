import data from './ragas.json';
import type { Raga } from './types';
export * from './types';
export * from './tuning';
export * from './contour';
export * from './tala';
export { melakarta, CHROMATIC } from './melakarta';
export { KATTAIS } from './kattai';
export const RAGAS = data as Raga[];
