import { useEffect, useMemo, useRef, useState } from 'react';
import { audioContext } from '../audio/context';
import type { PitchFrame } from '../audio/pitch/types';
import { createTanpura } from '../audio/synth/tanpura';
import { playContour } from '../audio/synth/voice';
import { PitchGraph, type Attempt } from '../components/PitchGraph';
import { KattaiSelect, Pickers, RagaSelect } from '../components/Pickers';
import { generatePhrase } from '../exercises/phrase/generate';
import { Button } from '../components/ui';
import { pickSwara, type Misses } from '../exercises/spotter/identify';
import { scoreAttempt, type Score } from '../exercises/spotter/scoring';
import {
  CHROMATIC, KATTAIS, POSITIONS, RAGAS, holdContour, positionName, hzToCents, label, melakarta, nearestSwara, ragaSwaras, renderContour,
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
}

export function App({ tab, kattai, ragaId, onKattai, onRaga }: Props) {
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

  const frames = useRef<PitchFrame[]>([]);
  const attempt = useRef<Attempt | null>(null);
  const misses = useRef<Misses>({});
  const tanpura = useRef<ReturnType<typeof createTanpura> | null>(null);
  const stopSound = useRef<(() => void) | null>(null);
  const timer = useRef<number>(undefined);
  const lastReadout = useRef(0);

  const target: Contour | null = useMemo(() => {
    if (mode === 'hear') return guess && mystery ? holdContour(mystery, raga) : null;
    return 'note' in choice ? holdContour(choice.note, raga) : renderContour(choice.prayoga, raga);
  }, [mode, choice, raga, guess, mystery]);

  const mic = useMic((frame) => {
    frames.current.push(frame);
    while (frames.current[0].time < frame.time - 7) frames.current.shift();
    const current = attempt.current;
    if (current && singing) {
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
    window.clearTimeout(timer.current);
    attempt.current = null;
    setSinging(false);
    setResult(null);
    tanpura.current?.setLevel(DRONE);
  };

  const play = (contour: Contour) => {
    quiet();
    tanpura.current?.setLevel(DUCKED);
    stopSound.current = playContour(contour, saHz, () => tanpura.current?.setLevel(DRONE));
  };

  useEffect(() => {
    if (!droneOn) return;
    tanpura.current = createTanpura(saHz);
    return () => { tanpura.current?.stop(); tanpura.current = null; };
  }, [droneOn, saHz]);

  // Leaving the screen silences any playback and pending scoring.
  useEffect(() => () => { stopSound.current?.(); window.clearTimeout(timer.current); }, []);

  // A new shruti or raga starts the exercise afresh.
  useEffect(() => {
    quiet();
    setMystery(null);
    setGuess(null);
    setChoice(tab === 'Phrase' ? { prayoga: generatePhrase(raga) } : { note: 'S' });
    setTally({ right: 0, total: 0 });
    misses.current = {};
  }, [raga, kattai]);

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
    const current: Attempt = { start: audioContext().currentTime, trace: [] };
    attempt.current = current;
    setSinging(true);
    tanpura.current?.setLevel(DUCKED);
    timer.current = window.setTimeout(() => {
      setSinging(false);
      setResult(scoreAttempt(current.trace, target) ?? 'quiet');
      tanpura.current?.setLevel(DRONE);
    }, (target.duration + 1) * 1000);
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
        <div className="absolute inset-2"><PitchGraph raga={scale} saHz={saHz} target={target} attempt={attempt} frames={frames} /></div>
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
        ) : singing ? 'Sing now…'
          : result === 'quiet' ? 'I did not hear enough. Sing a little longer or louder.'
          : result ? <Feedback score={result} />
          : phrase ? <span className="font-display text-2xl text-saffron">{phrase.notes.map((n) => n.note).join(' · ')}</span>
          : <>Sing <strong className="font-display text-2xl text-saffron">{chosen && (swaras.includes(chosen as SwaraId) || chosen === "S'" ? chosen : positionName(chosen as SwaraId))}</strong></>)}
      </p>

      {tab === 'Phrase' ? (
        <>
          <div className="grid grid-cols-[3fr_2fr] gap-2">
            <KattaiSelect kattai={kattai} onKattai={onKattai} />
            <Button aria-pressed={droneOn} onClick={() => { audioContext(); setDroneOn(!droneOn); }}>{droneOn ? 'Drone on' : 'Drone off'}</Button>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Button onClick={() => select({ prayoga: generatePhrase(raga) })}>New phrase</Button>
            <Button onClick={() => play(target!)}>Hear it</Button>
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
