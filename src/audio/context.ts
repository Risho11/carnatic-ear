let context: AudioContext | undefined;
/** One shared context. Call from a user gesture so mobile browsers allow sound. */
export function audioContext() {
  context ??= new AudioContext();
  if (context.state !== 'running') void context.resume();
  return context;
}
