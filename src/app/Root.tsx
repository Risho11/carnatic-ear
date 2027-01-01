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
  const [phraseTala, setPhraseTala] = useState('adi');
  const [aalapTala, setAalapTala] = useState('off');
  const [bpm, setBpm] = useState(80);
  const shared = { kattai, ragaId, onKattai: setKattai, onRaga: setRagaId };
  const tempo = { bpm, onBpm: setBpm };

  return (
    <div className="mx-auto flex h-dvh max-w-md flex-col">
      <div className="min-h-0 flex-1 overflow-y-auto">
        {tab === 'Flight' ? <Game kattai={kattai} />
          : tab === 'Aalap' ? <Aalap {...shared} tala={{ ...tempo, talaId: aalapTala, onTala: setAalapTala }} />
          : <App key={tab} tab={tab} {...shared} tala={{ ...tempo, talaId: phraseTala, onTala: setPhraseTala }} />}
      </div>
      <BottomNav tab={tab} onTab={setTab} />
    </div>
  );
}
