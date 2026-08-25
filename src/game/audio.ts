/* Mini-sintetizador WebAudio para os efeitos do jogo. */

let ctx: AudioContext | null = null;
let muted = false;

export function setMuted(m: boolean) {
  muted = m;
}

function ac(): AudioContext | null {
  if (muted) return null;
  try {
    if (!ctx) {
      const AC =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
      if (!AC) return null;
      ctx = new AC();
    }
    if (ctx.state === "suspended") void ctx.resume();
    return ctx;
  } catch {
    return null;
  }
}

function tone(
  freq: number,
  dur: number,
  type: OscillatorType = "square",
  vol = 0.14,
  delay = 0,
  slideTo?: number
) {
  const c = ac();
  if (!c) return;
  try {
    const t0 = c.currentTime + delay;
    const o = c.createOscillator();
    const g = c.createGain();
    o.type = type;
    o.frequency.setValueAtTime(freq, t0);
    if (slideTo) o.frequency.exponentialRampToValueAtTime(Math.max(30, slideTo), t0 + dur);
    g.gain.setValueAtTime(vol, t0);
    g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
    o.connect(g);
    g.connect(c.destination);
    o.start(t0);
    o.stop(t0 + dur + 0.03);
  } catch {
    /* áudio nunca deve quebrar o jogo */
  }
}

export const sfx = {
  click() {
    tone(720, 0.06, "triangle", 0.11);
  },
  start() {
    tone(523, 0.08, "triangle", 0.14);
    tone(784, 0.11, "triangle", 0.14, 0.09);
  },
  eat() {
    tone(620, 0.06, "square", 0.12);
    tone(900, 0.09, "square", 0.12, 0.055);
  },
  bonus() {
    [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.09, "triangle", 0.15, i * 0.07));
  },
  die() {
    tone(320, 0.5, "sawtooth", 0.16, 0, 55);
    tone(190, 0.42, "square", 0.1, 0.07, 48);
  },
  win() {
    [523, 659, 784, 1047, 1319].forEach((f, i) => tone(f, 0.12, "triangle", 0.15, i * 0.09));
  },
  pause() {
    tone(392, 0.09, "sine", 0.11);
  },
  resume() {
    tone(540, 0.08, "sine", 0.11);
  },
};
