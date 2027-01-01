import { useEffect, useRef, type RefObject } from 'react';
import { HOLD, TOLERANCE, activeGate, swaraCents, type GameState, type Gate } from '../exercises/flappy/game';
import { readTheme } from '../styles/theme';
import { positionName } from '../theory';

const LOW = -80;
const HIGH = 1280;
// Room kept clear for the controls that float over the sky, in CSS pixels.
const TOP = 96;
const BOTTOM = 128;
const BIRD_X = 0.22; // share of the width
const PIPE = 54;

interface Props {
  game: RefObject<GameState>;
  /** Called once per animation frame, before drawing. */
  onTick: (dt: number) => void;
}

export function FlappyCanvas({ game, onTick }: Props) {
  const ref = useRef<HTMLCanvasElement>(null);
  const tick = useRef(onTick);
  tick.current = onTick;

  useEffect(() => {
    const canvas = ref.current!;
    const g = canvas.getContext('2d')!;
    const c = readTheme();
    let raf = 0;
    const trail: number[] = []; // recent bird heights, newest last
    let last: number | undefined;

    const draw = (now: number) => {
      raf = requestAnimationFrame(draw);
      // Capped, so a backgrounded tab does not fling gates past on return.
      tick.current(last === undefined ? 0 : Math.min(0.1, (now - last) / 1000));
      last = now;

      const ratio = Math.min(window.devicePixelRatio || 1, 2);
      const w = canvas.clientWidth, h = canvas.clientHeight;
      if (canvas.width !== Math.round(w * ratio) || canvas.height !== Math.round(h * ratio)) {
        canvas.width = Math.round(w * ratio);
        canvas.height = Math.round(h * ratio);
      }
      g.setTransform(ratio, 0, 0, ratio, 0, 0);
      g.clearRect(0, 0, w, h);

      const state = game.current;
      const birdX = w * BIRD_X;
      const scale = (h - TOP - BOTTOM) / (HIGH - LOW); // pixels per cent
      const y = (cents: number) => h - BOTTOM - (cents - LOW) * scale;
      const gapHalf = TOLERANCE * scale;
      g.textBaseline = 'middle';

      // Both Sa lines, to orient by.
      g.strokeStyle = c.saffron;
      g.fillStyle = c.saffron;
      g.font = `12px ${c.fontSans}`;
      g.textAlign = 'left';
      for (const [cents, name] of [[0, 'S'], [1200, "S'"]] as const) {
        g.globalAlpha = 0.25;
        g.beginPath();
        g.moveTo(22, y(cents));
        g.lineTo(w, y(cents));
        g.stroke();
        g.globalAlpha = 0.8;
        g.fillText(name, 4, y(cents));
      }
      g.globalAlpha = 1;

      const active = activeGate(state);
      for (const gate of state.gates) drawGate(gate, gate.id === active?.id);

      function drawGate(gate: Gate, isActive: boolean) {
        const x = birdX + gate.x * (w - birdX) - PIPE / 2;
        const mid = y(swaraCents(gate.swara));
        const edge = gate.result === 'pass' ? c.good : gate.result === 'miss' ? c.voice
          : isActive && state.hold > 0 ? c.good : c.ink;
        g.fillStyle = gate.id % 2 ? c.pillar : c.clay;
        g.beginPath();
        g.roundRect(x, -14, PIPE, Math.max(0, mid - gapHalf + 14), 14);
        g.roundRect(x, mid + gapHalf, PIPE, Math.max(0, h - mid - gapHalf + 14), 14);
        g.fill();
        g.fillStyle = edge;
        g.fillRect(x + 8, mid - gapHalf - 6, PIPE - 16, 3);
        g.fillRect(x + 8, mid + gapHalf + 3, PIPE - 16, 3);
        const name = positionName(gate.swara);
        g.fillStyle = c.ink;
        g.font = `${name.length > 3 ? 17 : 26}px ${c.fontDisplay}`;
        g.textAlign = 'center';
        g.fillText(name, x + PIPE / 2, mid);
      }

      // The bird, with a sparkle trail of where your voice has been.
      const by = y(state.bird);
      trail.push(state.bird);
      if (trail.length > 45) trail.shift();
      g.strokeStyle = c.voice;
      g.lineWidth = 4;
      g.lineCap = g.lineJoin = 'round';
      g.beginPath();
      trail.forEach((cents, i) => {
        const tx = birdX - (trail.length - 1 - i) * (birdX / 45);
        if (i) g.lineTo(tx, y(cents)); else g.moveTo(tx, y(cents));
      });
      g.stroke();
      g.lineWidth = 1;
      [8, 18, 30, 40].forEach((back, n) => {
        const cents = trail[trail.length - 1 - back];
        if (cents !== undefined) sparkle(birdX - back * (birdX / 45), y(cents) + (n % 2 ? -12 : 14), 5 + (n % 3) * 2, [c.saffron, c.ink, c.voice, c.good][n]);
      });
      g.fillStyle = c.voice;
      g.strokeStyle = c.ink;
      g.lineWidth = 2.5;
      g.beginPath();
      g.arc(birdX, by, 13, 0, 2 * Math.PI);
      g.fill();
      g.stroke();
      g.lineWidth = 1;
      g.fillStyle = c.bg;
      g.beginPath();
      g.arc(birdX + 5, by - 4, 2.8, 0, 2 * Math.PI);
      g.fill();
      if (state.hold > 0) {
        g.strokeStyle = c.good;
        g.lineWidth = 3;
        g.beginPath();
        g.arc(birdX, by, 19, -Math.PI / 2, -Math.PI / 2 + Math.min(1, state.hold / HOLD) * 2 * Math.PI);
        g.stroke();
        g.lineWidth = 1;
      }
    };
    function sparkle(x: number, y: number, r: number, color: string) {
      g.fillStyle = color;
      g.beginPath();
      g.moveTo(x, y - r);
      g.quadraticCurveTo(x, y, x + r, y);
      g.quadraticCurveTo(x, y, x, y + r);
      g.quadraticCurveTo(x, y, x - r, y);
      g.quadraticCurveTo(x, y, x, y - r);
      g.fill();
    }
    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [game]);

  return <canvas ref={ref} className="h-full w-full" role="img" aria-label="Bird flying at the height of your voice towards swara gates" />;
}
