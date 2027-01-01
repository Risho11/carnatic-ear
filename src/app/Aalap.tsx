import { useEffect, useMemo, useRef, useState } from 'react';
import { audioContext } from '../audio/context';
import type { PitchFrame } from '../audio/pitch/types';
import { playClip } from '../audio/synth/clip';
import { createTanpura } from '../audio/synth/tanpura';
import { startClicks } from '../audio/synth/click';
import { TalaBar, TalaControls, type TalaSettings } from '../components/Tala';
import { KattaiSlider, RagaSelect } from '../components/Pickers';
import { PitchGraph, type Attempt, type Playback } from '../components/PitchGraph';
import { Button } from '../components/ui';
import { guideStages } from '../exercises/aalap/guide';
import { judgeLanding, landingSwaras } from '../exercises/aalap/landing';
import { createHoldDetector, nameOf, transcribe, type Bloom, type Sung } from '../exercises/aalap/transcribe';
import type { TracePoint } from '../exercises/spotter/scoring';
import { KATTAIS, RAGAS, TALAS, hzToCents, melakarta } from '../theory';
import { useMic } from './useMic';

const MAX_SECONDS = 180;
const DRONE = 0.5;

interface Props {
  kattai: number;
  ragaId: string;
  onKattai: (k: number) => void;
  onRaga: (id: string) => void;
  tala: TalaSettings;
}

interface Take { audio: Blob; trace: TracePoint[]; sung: Sung[] }

export function Aalap({ kattai, ragaId, onKattai, onRaga, tala: talaSettings }: Props) {
  const raga = useMemo(() => RAGAS.find((r) => r.id === ragaId) ?? melakarta(+ragaId.slice(5)), [ragaId]);
  const saHz = KATTAIS[kattai].hz;
  const stages = useMemo(() => guideStages(raga), [raga]);
  const [singing, setSinging] = useState(false);
  const [take, setTake] = useState<Take | null>(null);
  const [playing, setPlaying] = useState(false);
  const [at, setAt] = useState<number | null>(null); // seconds into the replay
  const [droneOn, setDroneOn] = useState(false);
  const [guideOn, setGuideOn] = useState(true);
  const [stage, setStage] = useState(0);
  const [current, setCurrent] = useState<{ name: string; inRaga: boolean } | null>(null);
  const [note, setNote] = useState('');

  const tala = TALAS.find((t) => t.id === talaSettings.talaId);
  const beatSeconds = 60 / talaSettings.bpm;
  const cycle = (tala?.beats.length ?? 0) * beatSeconds;
  const [talaStart, setTalaStart] = useState<number | null>(null);
  const [landed, setLanded] = useState({ hit: 0, total: 0, last: null as boolean | null });
  const stopClicks = useRef<(() => void) | null>(null);
  const nextSam = useRef(1);
  const quietTala = () => { stopClicks.current?.(); stopClicks.current = null; setTalaStart(null); };

  const frames = useRef<PitchFrame[]>([]);
  const noAttempt = useRef<Attempt | null>(null);
  const blooms = useRef<Bloom[]>([]);
  const playback = useRef<Playback | null>(null);
  const session = useRef<{ start: number; trace: TracePoint[]; finish: () => Promise<Blob>; hold: ReturnType<typeof createHoldDetector>; held: number } | null>(null);
  const tanpura = useRef<ReturnType<typeof createTanpura> | null>(null);
  const stopClip = useRef<(() => void) | null>(null);
  const timer = useRef<number>(undefined);
  const lastReadout = useRef(0);

  const mic = useMic((frame) => {
    const active = session.current;
    if (!active) return;
    frames.current.push(frame);
    while (frames.current[0].time < frame.time - 7) frames.current.shift();
    const cents = frame.hz ? hzToCents(frame.hz, saHz) : null;
    active.trace.push({ t: frame.time - active.start, cents });
    if (cycle) {
      // Judge each sam once it has passed. The first one is where singing begins.
      const sam = nextSam.current * cycle;
      if (frame.time - active.start > sam + 0.65 * beatSeconds) {
        nextSam.current++;
        const ok = judgeLanding(active.trace, sam, beatSeconds, raga);
        if (ok !== null) setLanded((l) => ({ hit: l.hit + +ok, total: l.total + 1, last: ok }));
        if (ok && cents !== null) blooms.current = [...blooms.current, { time: frame.time, cents, strong: true, inRaga: true, name: '', swara: { swara: 'S', octave: 0 } }];
      }
    }
    const bloom = active.hold(frame.time, cents);
    if (bloom) {
      blooms.current = [...blooms.current.filter((b) => frame.time - b.time < 7), bloom];
      setNote(bloom.inRaga ? '' : `${bloom.name} is outside ${raga.name}`);
      const goal = stages[stage]?.note;
      // Two rests on the suggested swara move the guide along.
      if (goal && bloom.swara.swara === goal.swara && bloom.swara.octave === goal.octave && ++active.held >= 2) {
        active.held = 0;
        setStage((s) => Math.min(stages.length - 1, s + 1));
      }
    }
    if (frame.time - lastReadout.current > 0.12) {
      lastReadout.current = frame.time;
      setCurrent(cents === null ? null : nameOf(cents, raga));
    }
  });

  const silence = () => {
    stopClip.current?.();
    stopClip.current = null;
    playback.current = null;
    setPlaying(false);
    setAt(null);
    tanpura.current?.setLevel(DRONE);
  };

  const stop = async () => {
    const active = session.current;
    if (!active) return;
    session.current = null;
    quietTala();
    window.clearTimeout(timer.current);
    const audio = await active.finish();
    setSinging(false);
    setCurrent(null);
    setNote('');
    const sung = transcribe(active.trace, raga);
    setTake({ audio, trace: active.trace, sung });
    mic.stop();
  };
  const latestStop = useRef(stop);
  latestStop.current = stop;

  const start = async () => {
    silence();
    audioContext();
    if (!(await mic.start()) || session.current) return;
    frames.current = [];
    blooms.current = [];
    setTake(null);
    setStage(0);
    const begin = audioContext().currentTime + 0.1;
    session.current = { start: begin, trace: [], finish: mic.record(), hold: createHoldDetector(raga), held: 0 };
    nextSam.current = 1;
    setLanded({ hit: 0, total: 0, last: null });
    if (tala) { stopClicks.current = startClicks(tala, beatSeconds, begin); setTalaStart(begin); }
    timer.current = window.setTimeout(() => void latestStop.current(), MAX_SECONDS * 1000);
    setSinging(true);
  };

  const replay = () => {
    if (!take) return;
    silence();
    tanpura.current?.setLevel(0.12);
    playback.current = { trace: take.trace, from: 0, to: seconds, startedAt: audioContext().currentTime };
    setPlaying(true);
    stopClip.current = playClip(take.audio, 0, seconds, silence);
  };

  // Light up each swara as the replay reaches it.
  useEffect(() => {
    if (!playing) return;
    const id = window.setInterval(() => {
      const now = playback.current;
      if (now) setAt(audioContext().currentTime - now.startedAt);
    }, 100);
    return () => window.clearInterval(id);
  }, [playing]);

  useEffect(() => {
    if (!droneOn) return;
    tanpura.current = createTanpura(saHz);
    return () => { tanpura.current?.stop(); tanpura.current = null; };
  }, [droneOn, saHz]);

  // A new raga or shruti clears the take; leaving the screen stops everything.
  useEffect(() => () => {
    window.clearTimeout(timer.current);
    stopClip.current?.();
    stopClicks.current?.();
    if (session.current) void session.current.finish().catch(() => {});
    session.current = null;
  }, []);
  const reset = (change: () => void) => {
    silence();
    session.current = null;
    quietTala();
    setLanded({ hit: 0, total: 0, last: null });
    window.clearTimeout(timer.current);
    mic.stop();
    frames.current = [];
    blooms.current = [];
    setSinging(false);
    setTake(null);
    setStage(0);
    setCurrent(null);
    setNote('');
    change();
  };

  const seconds = take?.trace.at(-1)?.t ?? 0;

  if (take) {
    const lit = at === null ? -1 : take.sung.reduce((found, n, i) => (n.start <= at ? i : found), -1);
    return (
      <main className="flex h-full min-h-144 flex-col gap-3 p-3">
        <h1 className="text-center font-display text-3xl text-saffron">Your aalap</h1>
        <p className="text-center text-muted">{raga.name} · Kattai {KATTAIS[kattai].label}</p>
        {landed.total > 0 && <p className="text-center text-saffron">Landed on sam {landed.hit} of {landed.total} times</p>}

        <section className="min-h-0 flex-1 overflow-y-auto rounded-card bg-surface/80 p-4">
          {take.sung.length ? (
            <ol className="flex flex-wrap items-baseline justify-center gap-x-4 gap-y-3 font-display text-3xl" data-testid="sung">
              {take.sung.map((s, i) => (
                <li key={s.start} aria-label={`${s.name}${s.shake ? ' with a shake' : ''}${s.inRaga ? '' : ', outside the raga'}`}
                  className={`${i === lit ? 'scale-125 text-voice' : s.inRaga ? 'text-ink' : 'italic text-muted'} ${s.shake ? 'underline decoration-wavy underline-offset-8' : ''}`}>
                  {s.name}
                </li>
              ))}
            </ol>
          ) : <p className="text-center text-muted">No swara was held long enough to name.</p>}
        </section>

        <div className={`relative h-40 rounded-card bg-surface/80 p-2 ${playing ? '' : 'hidden'}`}>
          <div className="absolute inset-2">
            <PitchGraph raga={raga} saHz={saHz} target={null} attempt={noAttempt} frames={frames} playback={playback} />
          </div>
        </div>

        <div className="grid grid-cols-2 gap-2">
          <Button onClick={playing ? silence : replay}>{playing ? 'Stop' : 'Replay all'}</Button>
          <Button tone="primary" onClick={start}>Sing again</Button>
        </div>
        <Button onClick={() => reset(() => {})}>Done</Button>
      </main>
    );
  }

  return (
    <main className="flex min-h-full flex-col gap-3 p-3">
      <RagaSelect ragaId={ragaId} onRaga={(id) => reset(() => onRaga(id))} />

      <section className="relative min-h-56 flex-1 rounded-card bg-surface/80 p-2">
        <div className="absolute inset-2">
          <PitchGraph raga={raga} saHz={saHz} target={null} attempt={noAttempt} frames={frames} playback={playback} blooms={blooms} />
        </div>
        {current && <div className={`pointer-events-none absolute right-3 top-2 font-display text-4xl ${current.inRaga ? 'text-voice' : 'text-muted'}`}>{current.name}</div>}
      </section>

        <p className="min-h-14 text-center" aria-live="polite">
          {mic.error || note || (tala && landed.last !== null ? <span className={`font-display text-2xl ${landed.last ? 'text-good' : 'text-muted'}`}>{landed.last ? 'Landed!' : `Land on ${landingSwaras(raga).join(' or ')} at 1`}</span> : guideOn ? <span className="font-display text-2xl text-saffron">{stages[stage].text}</span> : 'Sing freely.')}
        </p>
      {tala ? <TalaBar tala={tala} beatSeconds={beatSeconds} start={talaStart} /> : null}
      {tala && <p className="text-center text-sm text-muted">End each phrase on {landingSwaras(raga).join(', ')} as the count comes back to 1.</p>}
      <TalaControls {...talaSettings} allowOff disabled={singing} />
      <div className="grid grid-cols-2 gap-2">
        <Button aria-pressed={guideOn} onClick={() => setGuideOn(!guideOn)}>{guideOn ? 'Guide on' : 'Guide off'}</Button>
        <Button disabled={!singing || !guideOn || stage >= stages.length - 1} onClick={() => setStage(stage + 1)}>Next idea</Button>
      </div>
      <div className="grid grid-cols-[1fr_auto] gap-2">
        <KattaiSlider kattai={kattai} onKattai={(k) => reset(() => onKattai(k))} />
        <Button aria-pressed={droneOn} onClick={() => { audioContext(); setDroneOn(!droneOn); }}>{droneOn ? 'Drone on' : 'Drone off'}</Button>
      </div>
      <Button tone="primary" onClick={singing ? stop : start}>{singing ? 'Stop' : 'Start singing'}</Button>
    </main>
  );
}
