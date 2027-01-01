import { useState } from 'react';
import { BottomNav, type Tab } from '../components/BottomNav';
import { Aalap } from './Aalap';
import { App } from './App';
import { Game } from './Game';

/** Only one screen is mounted at a time, so leaving it releases its mic, drone and playback. */
export function Root() {
  const [tab, setTab] = useState<Tab>('Ear');
  const [kattai, setKattai] = useState(0);
  const [ragaId, setRagaId] = useState('mohanam');
  const shared = { kattai, ragaId, onKattai: setKattai, onRaga: setRagaId };

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'Flight' ? <Game kattai={kattai} />
          : tab === 'Aalap' ? <Aalap {...shared} />
          : <App key={tab} tab={tab} {...shared} />}
      </div>
      <BottomNav tab={tab} onTab={setTab} />
    </div>
  );
}
