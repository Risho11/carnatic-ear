import { useState } from 'react';
import { Button } from '../components/ui';
import { App } from './App';
import { Game } from './Game';

/** Only one screen is mounted at a time, so leaving it releases its mic, drone and playback. */
export function Root() {
  const [screen, setScreen] = useState<'practice' | 'game'>('practice');
  const [kattai, setKattai] = useState(0);
  const [ragaId, setRagaId] = useState('mohanam');

  const nav = (
    <nav className="grid grid-cols-2 gap-1 rounded-card bg-surface p-1">
      {([['practice', 'Practice'], ['game', 'Sing Flight']] as const).map(([value, text]) => (
        <Button key={value} tone={screen === value ? 'primary' : 'plain'} aria-current={screen === value ? 'page' : undefined} onClick={() => setScreen(value)}>{text}</Button>
      ))}
    </nav>
  );

  return screen === 'game'
    ? <Game kattai={kattai} onBack={() => setScreen('practice')} />
    : <App nav={nav} kattai={kattai} onKattai={setKattai} ragaId={ragaId} onRaga={setRagaId} />;
}
