/** Short median filter: removes octave blips without flattening gamaka oscillation. */
export function createSmoother(size = 5) {
  let history: number[] = [];
  let silent = 0;
  return (hz: number | null): number | null => {
    if (hz === null) {
      if (++silent > 3) history = [];
      return null;
    }
    silent = 0;
    history = [...history, hz].slice(-size);
    return [...history].sort((a, b) => a - b)[history.length >> 1];
  };
}
