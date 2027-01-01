import { useEffect, useMemo, useRef, useState } from 'react';
import { audioContext } from '../audio/context';
import type { PitchFrame } from '../audio/pitch/types';
import { createTanpura } from '../audio/synth/tanpura';
import { playContour } from '../audio/synth/voice';
import { startClicks } from '../audio/synth/click';
import { TalaBar, TalaControls, type TalaSettings } from '../components/Tala';
import { PitchGraph, type Attempt } from '../components/PitchGraph';
import { KattaiSlider, Pickers, RagaSelect } from '../components/Pickers';
import { SPEEDS, atSpeed, generatePhrase, notation } from '../exercises/phrase/generate';
import { Button } from '../components/ui';
import { pickSwara, type Misses } from '../exercises/spotter/identify';
import { scoreAttempt, type Score } from '../exercises/spotter/scoring';
import {
  CHROMATIC, KATTAIS, POSITIONS, RAGAS, holdContour, positionName, hzToCents, label, melakarta, nearestSwara, ragaSwaras, renderContour, TALAS,
  type Contour, type Prayoga, type SwaraId,
} from '../theory';
import { useMic } from './useMic';

type Mode = 'hear' | 'sing';
type Choice = { note: string } | { prayoga: Prayoga };
const DRONE = 0.5;
const DUCKED = 0.12;

interface Props {
  tab: 'Ear' | 'Phrase';
  kattai: number;
  ragaId: string;
  onKattai: (k: number) => void;
  onRaga: (id: string) => void;
  tala: TalaSettings;
}

/** Bar lines at the claps, a double bar where the cycle ends. */
function Notation({ groups }: { groups: string[] }) {
  return (
    <span className="flex flex-wrap items-center justify-center gap-x-2 font-display text-base text-saffron">
      {groups.map((g, i) => (
        <span key={i} className="whitespace-nowrap">
          {g}
          {i < groups.length - 1 && <span className="pl-2 text-muted">{i === groups.length - 2 ? '||' : '|'}</span>}
        </span>
      ))}
    </span>
  );
}

export function App({ tab, kattai, ragaId, onKattai, onRaga, tala: talaSettings }: Props) {
  const [mode, setMode] = useState<Mode>(tab === 'Ear' ? 'hear' : 'sing');
  const [choice, setChoice] = useState<Choice>({ note: 'G3' });
  const [mystery, setMystery] = useState<SwaraId | null>(null);
  const [guess, setGuess] = useState<SwaraId | null>(null);
  const [tally, setTally] = useState({ right: 0, total: 0 });
  const [singing, setSinging] = useState(false);
  const [result, setResult] = useState<Score | 'quiet' | null>(null);
  const [droneOn, setDroneOn] = useState(false);
  const [live, setLive] = useState<{ name: string; cents: number; hz: number } | null>(null);

  const raga = useMemo(() => RAGAS.find((r) => r.id === ragaId) ?? melakarta(+ragaId.slice(5)), [ragaId]);
  const saHz = KATTAIS[kattai].hz;
  const swaras = useMemo(() => ragaSwaras(raga), [raga]);
  // The mystery game covers every pitch, so its graph and readout do too.
  const scale = mode === 'hear' ? CHROMATIC : raga;

  const tala = TALAS.find((t) => t.id === talaSettings.talaId) ?? TALAS[0];
  const beatSeconds = 60 / talaSettings.bpm;
  const [talaStart, setTalaStart] = useState<number | null>(null);
  const stopClicks = useRef<(() => void) | null>(null);
  const quietTala = () => { stopClicks.current?.(); stopClicks.current = null; setTalaStart(null); };
  const runTala = (start: number) => { quietTala(); stopClicks.current = startClicks(tala, beatSeconds, start); setTalaStart(start); };

  const frames = useRef<PitchFrame[]>([]);
  const attempt = useRef<Attempt | null>(null);
  const misses = useRef<Misses>({});
  const tanpura = useRef<ReturnType<typeof createTanpura> | null>(null);
  const stopSound = useRef<(() => void) | null>(null);
  const timer = useRef<number>(undefined);
  const lastReadout = useRef(0);

  const [speed, setSpeed] = useState(1);

  const target: Contour | null = useMemo(() => {
    if (mode === 'hear') return guess && mystery ? holdContour(mystery, raga) : null;
    // Two swaras to a beat, so phrases sit on the thalam.
    if ('note' in choice) return holdContour(choice.note, raga);
    const fast = atSpeed(choice.prayoga, speed, beatSeconds / 2);
    return renderContour(fast.phrase, raga, fast.unit);
  }, [mode, choice, raga, guess, mystery, beatSeconds, speed]);

  // While the app is making sound the mic hears it too, so nothing is drawn or scored from it.
  const deafUntil = useRef(0);
  const heard = useRef<number | null>(null);
  const deafFor = (seconds: number) => {
    deafUntil.current = audioContext().currentTime + seconds + 0.35;
    frames.current = [];
    setLive(null);
  };

  const mic = useMic((frame) => {
    if (frame.time < deafUntil.current) return;
    frames.current.push(frame);
    while (frames.current[0].time < frame.time - 7) frames.current.shift();
    const current = attempt.current;
    if (current && singing && frame.time >= current.start) {
      current.trace.push({ t: frame.time - current.start, cents: frame.hz ? hzToCents(frame.hz, saHz) : null });
    }
    if (frame.time - lastReadout.current > 0.12) {
      lastReadout.current = frame.time;
      if (!frame.hz) return setLive(null);
      const { note, offset } = nearestSwara(hzToCents(frame.hz, saHz), scale);
      setLive({ name: mode === 'hear' ? positionName(note.swara) : label(note), cents: Math.round(offset), hz: frame.hz });
    }
  });

  const quiet = () => {
    stopSound.current?.();
    stopSound.current = null;
    deafUntil.current = 0;
    heard.current = null;
    window.clearTimeout(timer.current);
    attempt.current = null;
    quietTala();
    setSinging(false);
    setResult(null);
    tanpura.current?.setLevel(DRONE);
  };

  const play = (contour: Contour) => {
    quiet();
    deafFor(contour.duration);
    tanpura.current?.setLevel(DUCKED);
    // Follow along only when what is playing is the line on screen.
    if (target && contour.duration === target.duration) heard.current = audioContext().currentTime + 0.05;
    stopSound.current = playContour(contour, saHz, () => { heard.current = null; tanpura.current?.setLevel(DRONE); });
  };

  useEffect(() => {
    if (!droneOn) return;
    tanpura.current = createTanpura(saHz);
    return () => { tanpura.current?.stop(); tanpura.current = null; };
  }, [droneOn, saHz]);

  // Leaving the screen silences any playback and pending scoring.
  useEffect(() => () => { stopSound.current?.(); stopClicks.current?.(); window.clearTimeout(timer.current); }, []);

  // A new shruti or raga starts the exercise afresh.
  useEffect(() => {
    quiet();
    setMystery(null);
    setGuess(null);
    setChoice(tab === 'Phrase' ? { prayoga: generatePhrase(raga, tala.beats.length) } : { note: 'S' });
    setTally({ right: 0, total: 0 });
    misses.current = {};
  }, [raga, kattai, tala]);

  const nextMystery = () => {
    const next = pickSwara(POSITIONS, misses.current, mystery ?? undefined);
    setMystery(next);
    setGuess(null);
    play(holdContour(next, raga, 1.8));
  };

  const answer = (swara: SwaraId) => {
    if (!mystery || guess) return;
    setGuess(swara);
    const right = swara === mystery;
    setTally((t) => ({ right: t.right + +right, total: t.total + 1 }));
    misses.current[mystery] = Math.max(0, (misses.current[mystery] ?? 0) + (right ? -1 : 2));
  };

  const sing = async () => {
    quiet();
    if (!target || !(await mic.start())) return;
    // A phrase gets one full cycle counted in, and begins on sam.
    const now = audioContext().currentTime + 0.1;
    const countIn = tab === 'Phrase' ? tala.beats.length * beatSeconds : 0;
    const current: Attempt = { start: now + countIn, trace: [] };
    if (countIn) runTala(now);
    attempt.current = current;
    setSinging(true);
    tanpura.current?.setLevel(DUCKED);
    timer.current = window.setTimeout(() => {
      quietTala();
      setSinging(false);
      setResult(scoreAttempt(current.trace, target) ?? 'quiet');
      tanpura.current?.setLevel(DRONE);
    }, (countIn + target.duration + 1) * 1000);
  };

  const select = (next: Choice) => { quiet(); setChoice(next); };
  const backToListening = () => { quiet(); setMode('hear'); };
  const singMystery = () => { select({ note: mystery! }); setMode('sing'); };

  const phrase = 'prayoga' in choice ? choice.prayoga : null;
  const pad: string[] = POSITIONS;
  const chosen = 'note' in choice ? choice.note : null;

  return (
    <main className="flex min-h-full flex-col gap-3 p-3">
      {tab === 'Phrase' ? <RagaSelect ragaId={ragaId} onRaga={onRaga} /> : <Pickers kattai={kattai} ragaId={ragaId} onKattai={onKattai} onRaga={onRaga} />}

      <section className="relative min-h-56 flex-1 rounded-card bg-surface p-2">
        <div className="absolute inset-2"><PitchGraph raga={scale} saHz={saHz} target={target} attempt={attempt} frames={frames} heard={heard} /></div>
        {live && (
          <div className="pointer-events-none absolute right-3 top-2 text-right tabular-nums">
            <div className="font-display text-3xl text-voice">{live.name}</div>
            <div className="text-sm text-muted">{live.cents > 0 ? '+' : ''}{live.cents}¢ · {live.hz.toFixed(0)} Hz</div>
          </div>
        )}
      </section>

      <p className="min-h-12 text-center" aria-live="polite">
        {mic.error || (mode === 'hear' ? (
          !mystery ? 'Listen to Sa, then play a mystery swara.'
          : !guess ? 'Which swara was that?'
          : guess === mystery ? `Yes, ${positionName(mystery)}. (${tally.right}/${tally.total})`
          : `It was ${positionName(mystery)}, not ${positionName(guess)}. Compare them. (${tally.right}/${tally.total})`
        ) : singing ? (tab === 'Phrase' ? 'Count in, then sing on 1.' : 'Sing now…')
          : result === 'quiet' ? 'I did not hear enough. Sing a little longer or louder.'
          : result ? <Feedback score={result} />
          : phrase ? <Notation groups={notation(phrase, tala)} />
          : <>Sing <strong className="font-display text-2xl text-saffron">{chosen && (swaras.includes(chosen as SwaraId) || chosen === "S'" ? chosen : positionName(chosen as SwaraId))}</strong></>)}
      </p>

      {tab === 'Phrase' ? (
        <>
          <TalaBar tala={tala} beatSeconds={beatSeconds} start={talaStart} countIn={singing ? tala.beats.length : 0} />
          <TalaControls {...talaSettings} disabled={singing} />
          <div className="grid grid-cols-3 gap-2" role="group" aria-label="Speed">
            {SPEEDS.map((n, i) => (
              <Button key={n} aria-pressed={speed === n} disabled={singing}
                className={speed === n ? 'ring-2 ring-saffron' : ''}
                onClick={() => { quiet(); setSpeed(n); }}>
                {['1st', '2nd', '3rd'][i]} speed
              </Button>
            ))}
          </div>
          <div className="grid grid-cols-[1fr_auto] gap-2">
            <KattaiSlider kattai={kattai} onKattai={onKattai} />
            <Button aria-pressed={droneOn} onClick={() => { audioContext(); setDroneOn(!droneOn); }}>{droneOn ? 'Drone on' : 'Drone off'}</Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Button onClick={() => select({ prayoga: generatePhrase(raga, tala.beats.length) })}>New</Button>
            <Button onClick={() => { play(target!); runTala(audioContext().currentTime + 0.05); timer.current = window.setTimeout(quietTala, target!.duration * 1000 + 100); }}>Hear it</Button>
            <Button tone="primary" disabled={singing} onClick={sing}>{singing ? 'Listening' : 'Sing'}</Button>
          </div>
        </>
      ) : (
        <>
          {mode === 'hear' && (
            <div className="grid grid-cols-4 gap-2">
              {pad.map((s) => (
                <Button key={s} tone={guess && s === mystery ? 'good' : guess === s ? 'primary' : 'plain'} className="font-display text-xl" disabled={!mystery}
                  onClick={() => guess ? play(holdContour(s as SwaraId, raga, 1.2)) : answer(s as SwaraId)}>
                  {positionName(s as SwaraId)}
                </Button>
              ))}
            </div>
          )}
          {mode === 'hear' ? (
            <div className="grid grid-cols-3 gap-2">
              <Button onClick={() => play(holdContour('S', raga, 1.5))}>Hear Sa</Button>
              <Button disabled={!mystery} onClick={() => play(holdContour(mystery!, raga, 1.8))}>Replay</Button>
              <Button tone="primary" onClick={nextMystery}>{mystery ? 'Next' : 'Play'}</Button>
              {guess && <Button className="col-span-3" onClick={singMystery}>Now sing {positionName(mystery!)}</Button>}
            </div>
          ) : (
            <div className="grid grid-cols-3 gap-2">
              <Button onClick={backToListening}>Back</Button>
              <Button onClick={() => play(target!)}>Hear it</Button>
              <Button tone="primary" disabled={singing} onClick={sing}>{singing ? 'Listening' : 'Sing'}</Button>
            </div>
          )}
          <Button aria-pressed={droneOn} onClick={() => { audioContext(); setDroneOn(!droneOn); }}>{droneOn ? 'Drone on' : 'Drone off'}</Button>
        </>
      )}
      <p className="text-center text-sm text-muted">Use headphones so the mic hears only you.</p>
    </main>
  );
}

function Feedback({ score }: { score: Score }) {
  const lean = Math.abs(score.offset) <= 15 ? 'centred' : `${Math.abs(score.offset)}¢ ${score.offset > 0 ? 'high' : 'low'}`;
  return <><strong className="font-display text-2xl text-saffron">{score.percent}%</strong> on target · {lean}</>;
}
