import { useEffect, useRef, useState } from 'react';
import { audioContext } from '../audio/context';
import { playContour } from '../audio/synth/voice';
import { FlappyCanvas } from '../components/FlappyCanvas';
import { Button } from '../components/ui';
import { loadBest, saveBest } from '../exercises/flappy/best';
import { LIVES, TOLERANCE, activeGate, newGame, offsetFrom, step, type GameState } from '../exercises/flappy/game';
import { CHROMATIC, KATTAIS, holdContour, hzToCents, positionName } from '../theory';
import { useMic } from './useMic';

const SA_SECONDS = 1.5;

type Phase = 'ready' | 'playing' | 'over';

const hudOf = (s: GameState, cents: number | null) => {
  const gate = activeGate(s)!;
  const off = cents === null ? null : offsetFrom(cents, gate.swara);
  const name = positionName(gate.swara);
  return {
    score: s.score,
    lives: s.lives,
    hint: off === null ? (s.waiting === null ? `Sing ${name}` : `Waiting for you: sing ${name}`)
      : Math.abs(off) <= TOLERANCE ? `${name}, hold it` : off < 0 ? `${name}: higher ↑` : `${name}: lower ↓`,
  };
};

export function Game(p: { kattai: number; onBack: () => void }) {
  const saHz = KATTAIS[p.kattai].hz;
  const [phase, setPhase] = useState<Phase>('ready');
  const [best, setBest] = useState(() => loadBest());
  const game = useRef<GameState>(null!);
  game.current ??= newGame();
  const [hud, setHud] = useState(() => hudOf(game.current, null));
  const heard = useRef<{ time: number; hz: number | null }>({ time: 0, hz: null });
  const deafUntil = useRef(0);
  const stopSa = useRef<(() => void) | null>(null);
  const lastHud = useRef(0);

  const mic = useMic((frame) => { heard.current = frame; });

  useEffect(() => () => stopSa.current?.(), []);

  const tick = (dt: number) => {
    if (phase !== 'playing' || !mic.on) return;
    const now = audioContext().currentTime;
    // The world holds still while Sa sounds, so playback cannot score.
    if (now < deafUntil.current) return;
    const { time, hz } = heard.current;
    const cents = hz && now - time < 0.25 ? hzToCents(hz, saHz) : null;
    const next = step(game.current, cents, dt);
    const changed = next.score !== game.current.score || next.lives !== game.current.lives;
    game.current = next;
    if (changed || now - lastHud.current > 0.15) {
      lastHud.current = now;
      setHud(hudOf(next, cents));
    }
    if (next.score > best) { setBest(next.score); saveBest(next.score); }
    if (next.over) setPhase('over');
  };

  const start = async () => {
    audioContext();
    if (!(await mic.start())) return;
    game.current = newGame();
    setHud(hudOf(game.current, null));
    setPhase('playing');
  };

  const hearSa = () => {
    stopSa.current?.();
    deafUntil.current = audioContext().currentTime + SA_SECONDS + 0.4;
    stopSa.current = playContour(holdContour('S', CHROMATIC, SA_SECONDS), saHz);
  };

  return (
    <main className="relative mx-auto h-dvh min-h-128 max-w-md overflow-hidden bg-surface">
      <div className="absolute inset-0"><FlappyCanvas game={game} onTick={tick} /></div>

      <header className="absolute inset-x-3 top-3 grid grid-cols-[1fr_auto_1fr] items-start gap-2 tabular-nums">
        <Button className="justify-self-start" onClick={p.onBack}>← Back</Button>
        <strong className="font-display text-5xl text-saffron" aria-label="Score" data-testid="score">{hud.score}</strong>
        <div className="justify-self-end text-right">
          <div className="text-clay" aria-label={`${hud.lives} lives left`} data-testid="lives">{'●'.repeat(hud.lives)}{'○'.repeat(LIVES - hud.lives)}</div>
          <div className="text-sm text-muted">Best {best}</div>
        </div>
      </header>

      {phase !== 'playing' && (
        <div className="absolute inset-x-6 top-1/2 -translate-y-1/2 rounded-card bg-bg p-4 text-center">
          <h1 className="font-display text-3xl text-saffron">{phase === 'over' ? `You flew ${hud.score}` : 'Sing Flight'}</h1>
          <p className="mt-2 text-muted">Sing each gate's swara to fly through. Any octave counts. Headphones help.</p>
          <p className="mt-2 text-sm text-muted">Sa is kattai {KATTAIS[p.kattai].label} ({KATTAIS[p.kattai].western}).</p>
        </div>
      )}

      <footer className="absolute inset-x-3 bottom-[max(0.75rem,env(safe-area-inset-bottom))] flex flex-col gap-2">
        <p className="min-h-7 text-center text-lg" aria-live="polite">{mic.error || (phase === 'playing' ? hud.hint : '')}</p>
        <div className="grid grid-cols-2 gap-2">
          <Button onClick={hearSa}>Hear Sa</Button>
          <Button tone="primary" onClick={start}>{phase === 'ready' ? 'Start' : 'Restart'}</Button>
        </div>
      </footer>
    </main>
  );
}
