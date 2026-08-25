import { useCallback, useEffect, useRef, useState, type RefObject } from "react";
import { setMuted as setAudioMuted, sfx } from "./audio";

export const COLS = 21;
export const ROWS = 21;
export const CELL = 48;
export const BOARD_PX = COLS * CELL;
const BONUS_MS = 6500;

export type Phase = "menu" | "playing" | "paused" | "over";
export type Diff = "easy" | "normal" | "hard";
export interface Vec {
  x: number;
  y: number;
}

export const DIFFS: Record<
  Diff,
  { label: string; base: number; mult: number; hint: string; dots: number; color: string }
> = {
  easy: { label: "Fácil", base: 175, mult: 1, hint: "passeio no jardim", dots: 1, color: "#4ade80" },
  normal: { label: "Médio", base: 125, mult: 2, hint: "ritmo de cobra", dots: 2, color: "#fbbf24" },
  hard: { label: "Difícil", base: 88, mult: 3, hint: "pura adrenalina", dots: 3, color: "#f87171" },
};

const BEST_KEY = "serpente.best.v1";
const MUTE_KEY = "serpente.muted.v1";

type BestMap = Record<Diff, number>;

const loadBest = (): BestMap => {
  try {
    const raw = localStorage.getItem(BEST_KEY);
    if (raw) {
      const p = JSON.parse(raw) as Partial<BestMap>;
      return { easy: p.easy ?? 0, normal: p.normal ?? 0, hard: p.hard ?? 0 };
    }
  } catch {
    /* noop */
  }
  return { easy: 0, normal: 0, hard: 0 };
};

const loadMuted = (): boolean => {
  try {
    return localStorage.getItem(MUTE_KEY) === "1";
  } catch {
    return false;
  }
};

interface Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  age: number;
  life: number;
  size: number;
  color: string;
  grav: number;
}

interface Floater {
  x: number;
  y: number;
  text: string;
  color: string;
  age: number;
}

interface Bonus {
  x: number;
  y: number;
  until: number;
}

const rand = (n: number) => Math.floor(Math.random() * n);

/* ============================= desenho ============================= */

function drawApple(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  now: number,
  golden: boolean,
  until?: number
) {
  const pulse = 1 + Math.sin(now / 240) * 0.05;
  const r = CELL * 0.32 * pulse;

  if (golden) {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(now / 900);
    ctx.strokeStyle = "rgba(251,191,36,0.55)";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    for (let i = 0; i < 8; i++) {
      ctx.beginPath();
      ctx.moveTo(r + 7, 0);
      ctx.lineTo(r + 15, 0);
      ctx.stroke();
      ctx.rotate(Math.PI / 4);
    }
    ctx.restore();
  }

  const grad = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.4, r * 0.2, cx, cy, r * 1.15);
  if (golden) {
    grad.addColorStop(0, "#fef08a");
    grad.addColorStop(1, "#f59e0b");
  } else {
    grad.addColorStop(0, "#fca5a5");
    grad.addColorStop(1, "#dc2626");
  }
  ctx.beginPath();
  ctx.arc(cx, cy, r, 0, Math.PI * 2);
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = golden ? "#b45309" : "#991b1b";
  ctx.stroke();

  ctx.strokeStyle = "#78350f";
  ctx.lineWidth = 3.5;
  ctx.lineCap = "round";
  ctx.beginPath();
  ctx.moveTo(cx + 1, cy - r + 2);
  ctx.quadraticCurveTo(cx + 3, cy - r - 6, cx + 7, cy - r - 8);
  ctx.stroke();

  ctx.beginPath();
  ctx.ellipse(cx + 10, cy - r - 4, 7, 3.6, -0.5, 0, Math.PI * 2);
  ctx.fillStyle = golden ? "#4ade80" : "#22c55e";
  ctx.fill();
  ctx.lineWidth = 2;
  ctx.strokeStyle = "#15803d";
  ctx.stroke();

  ctx.beginPath();
  ctx.arc(cx - r * 0.35, cy - r * 0.35, r * 0.2, 0, Math.PI * 2);
  ctx.fillStyle = "rgba(255,255,255,0.75)";
  ctx.fill();

  if (golden && until !== undefined) {
    const rem = Math.max(0, (until - now) / BONUS_MS);
    const blink = rem < 0.28 ? (Math.sin(now / 80) > 0 ? 0.9 : 0.25) : 0.9;
    ctx.globalAlpha = blink;
    ctx.strokeStyle = "#fbbf24";
    ctx.lineWidth = 5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.arc(cx, cy, CELL * 0.64, -Math.PI / 2, -Math.PI / 2 + rem * Math.PI * 2);
    ctx.stroke();
    ctx.globalAlpha = 1;
  }
}

interface Scene {
  snake: Vec[];
  prev: Vec[];
  dir: Vec;
  food: Vec;
  bonus: Bonus | null;
  phase: Phase;
  particles: Particle[];
  floaters: Floater[];
  shake: number;
}

function drawScene(ctx: CanvasRenderingContext2D, now: number, dt: number, t: number, st: Scene) {
  for (let i = st.particles.length - 1; i >= 0; i--) {
    const p = st.particles[i];
    p.age += dt;
    if (p.age >= p.life) {
      st.particles.splice(i, 1);
      continue;
    }
    p.x += p.vx * (dt / 16.7);
    p.y += p.vy * (dt / 16.7);
    p.vy += p.grav * (dt / 16.7);
  }
  for (let i = st.floaters.length - 1; i >= 0; i--) {
    const f = st.floaters[i];
    f.age += dt;
    if (f.age > 900) st.floaters.splice(i, 1);
  }

  ctx.clearRect(0, 0, BOARD_PX, BOARD_PX);
  ctx.save();
  if (st.shake > 0.15) {
    ctx.translate((Math.random() - 0.5) * st.shake, (Math.random() - 0.5) * st.shake);
  }

  /* tabuleiro claro */
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      ctx.fillStyle = (x + y) % 2 === 0 ? "#f0f8e2" : "#e3f1cc";
      ctx.fillRect(x * CELL, y * CELL, CELL, CELL);
    }
  }
  ctx.strokeStyle = "rgba(118,158,78,0.35)";
  ctx.lineWidth = 2;
  ctx.lineCap = "round";
  for (let y = 0; y < ROWS; y++) {
    for (let x = 0; x < COLS; x++) {
      const h = (x * 7 + y * 13) % 23;
      if (h < 2) {
        const bx = x * CELL + ((h * 13 + x * 11) % 26) + 11;
        const by = y * CELL + ((h * 17 + y * 7) % 26) + 11;
        ctx.beginPath();
        ctx.moveTo(bx, by + 6);
        ctx.lineTo(bx, by);
        ctx.moveTo(bx - 4, by + 7);
        ctx.lineTo(bx - 3, by + 1);
        ctx.stroke();
      }
    }
  }
  ctx.strokeStyle = "rgba(90,130,60,0.28)";
  ctx.lineWidth = 6;
  ctx.strokeRect(3, 3, BOARD_PX - 6, BOARD_PX - 6);

  /* comida */
  drawApple(ctx, (st.food.x + 0.5) * CELL, (st.food.y + 0.5) * CELL, now, false);
  if (st.bonus) {
    drawApple(ctx, (st.bonus.x + 0.5) * CELL, (st.bonus.y + 0.5) * CELL, now, true, st.bonus.until);
  }

  /* cobra (interpolada) */
  const pts = st.snake.map((p, i) => {
    const q = st.prev[i] ?? p;
    return {
      x: (q.x + (p.x - q.x) * t + 0.5) * CELL,
      y: (q.y + (p.y - q.y) * t + 0.5) * CELL,
    };
  });

  if (pts.length > 1) {
    ctx.lineJoin = "round";
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(pts[pts.length - 1].x, pts[pts.length - 1].y);
    for (let i = pts.length - 2; i >= 0; i--) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.strokeStyle = "#166534";
    ctx.lineWidth = CELL * 0.86;
    ctx.stroke();
    ctx.strokeStyle = "#4ade80";
    ctx.lineWidth = CELL * 0.62;
    ctx.stroke();
    ctx.strokeStyle = "rgba(217,249,208,0.42)";
    ctx.lineWidth = CELL * 0.2;
    ctx.stroke();
  }

  const h = pts[0];
  const d = st.dir;
  const hr = CELL * 0.47;

  if (st.phase === "playing" && now % 1600 < 240) {
    const ex = -d.y;
    const ey = d.x;
    const mx = h.x + d.x * hr;
    const my = h.y + d.y * hr;
    const tx = mx + d.x * 14;
    const ty = my + d.y * 14;
    ctx.strokeStyle = "#f87171";
    ctx.lineWidth = 3.5;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(mx, my);
    ctx.lineTo(tx, ty);
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx + ex * 4 + d.x * 3, ty + ey * 4 + d.y * 3);
    ctx.moveTo(tx, ty);
    ctx.lineTo(tx - ex * 4 + d.x * 3, ty - ey * 4 + d.y * 3);
    ctx.stroke();
  }

  ctx.beginPath();
  ctx.arc(h.x, h.y, hr, 0, Math.PI * 2);
  ctx.fillStyle = "#22c55e";
  ctx.fill();
  ctx.lineWidth = CELL * 0.12;
  ctx.strokeStyle = "#166534";
  ctx.stroke();

  const exo = -d.y;
  const eyo = d.x;
  for (const s of [-1, 1]) {
    const cx = h.x + exo * 9.5 * s + d.x * 5.5;
    const cy = h.y + eyo * 9.5 * s + d.y * 5.5;
    if (st.phase === "over") {
      ctx.strokeStyle = "#14532d";
      ctx.lineWidth = 3;
      ctx.lineCap = "round";
      ctx.beginPath();
      ctx.moveTo(cx - 4, cy - 4);
      ctx.lineTo(cx + 4, cy + 4);
      ctx.moveTo(cx + 4, cy - 4);
      ctx.lineTo(cx - 4, cy + 4);
      ctx.stroke();
    } else {
      ctx.beginPath();
      ctx.arc(cx, cy, 7, 0, Math.PI * 2);
      ctx.fillStyle = "#ffffff";
      ctx.fill();
      ctx.lineWidth = 2.5;
      ctx.strokeStyle = "#166534";
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(cx + d.x * 2.6, cy + d.y * 2.6, 3.2, 0, Math.PI * 2);
      ctx.fillStyle = "#14532d";
      ctx.fill();
    }
  }

  /* partículas */
  for (const p of st.particles) {
    const a = 1 - p.age / p.life;
    ctx.globalAlpha = Math.max(0, a);
    ctx.fillStyle = p.color;
    ctx.beginPath();
    ctx.arc(p.x, p.y, p.size * (0.5 + a * 0.5), 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  /* textos flutuantes */
  if (st.floaters.length > 0) {
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.font = "28px 'Lilita One', sans-serif";
    for (const f of st.floaters) {
      const a = 1 - f.age / 900;
      const y = f.y - f.age * 0.045;
      ctx.globalAlpha = Math.max(0, a);
      ctx.lineWidth = 6;
      ctx.strokeStyle = "rgba(20,50,28,0.85)";
      ctx.strokeText(f.text, f.x, y);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, y);
    }
    ctx.globalAlpha = 1;
  }

  /* vinheta suave */
  const g = ctx.createRadialGradient(
    BOARD_PX / 2,
    BOARD_PX / 2,
    BOARD_PX * 0.35,
    BOARD_PX / 2,
    BOARD_PX / 2,
    BOARD_PX * 0.72
  );
  g.addColorStop(0, "rgba(24,64,35,0)");
  g.addColorStop(1, "rgba(24,64,35,0.14)");
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, BOARD_PX, BOARD_PX);

  ctx.restore();
}

/* ============================= hook ============================= */

export function useSnakeGame(canvasRef: RefObject<HTMLCanvasElement | null>) {
  const [phase, setPhase] = useState<Phase>("menu");
  const [diff, setDiffState] = useState<Diff>("normal");
  const [score, setScore] = useState(0);
  const [bestMap, setBestMap] = useState<BestMap>(loadBest);
  const [isNewBest, setIsNewBest] = useState(false);
  const [won, setWon] = useState(false);
  const [fruits, setFruits] = useState(0);
  const [snakeLen, setSnakeLen] = useState(3);
  const [muted, setMutedState] = useState<boolean>(loadMuted);

  const phaseRef = useRef(phase);
  const diffRef = useRef(diff);
  const bestMapRef = useRef(bestMap);
  useEffect(() => {
    phaseRef.current = phase;
  }, [phase]);
  useEffect(() => {
    diffRef.current = diff;
  }, [diff]);
  useEffect(() => {
    bestMapRef.current = bestMap;
  }, [bestMap]);
  useEffect(() => {
    setAudioMuted(muted);
    try {
      localStorage.setItem(MUTE_KEY, muted ? "1" : "0");
    } catch {
      /* noop */
    }
  }, [muted]);

  const snake = useRef<Vec[]>([]);
  const prevSnake = useRef<Vec[]>([]);
  const dir = useRef<Vec>({ x: 1, y: 0 });
  const queue = useRef<Vec[]>([]);
  const food = useRef<Vec>({ x: 14, y: 10 });
  const bonus = useRef<Bonus | null>(null);
  const acc = useRef(0);
  const scoreRef = useRef(0);
  const fruitsRef = useRef(0);
  const particles = useRef<Particle[]>([]);
  const floaters = useRef<Floater[]>([]);
  const shakeMag = useRef(0);

  const emptyCells = (extra: Vec[] = []): Vec[] => {
    const taken = new Set<number>();
    for (const p of snake.current) taken.add(p.y * COLS + p.x);
    for (const p of extra) taken.add(p.y * COLS + p.x);
    const cells: Vec[] = [];
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        const k = y * COLS + x;
        if (!taken.has(k)) cells.push({ x, y });
      }
    }
    return cells;
  };

  const placeFood = (): boolean => {
    const cells = emptyCells(bonus.current ? [bonus.current] : []);
    if (cells.length === 0) return false;
    food.current = cells[rand(cells.length)];
    return true;
  };

  const spawnBonus = (now: number) => {
    const head = snake.current[0];
    let cells = emptyCells([food.current]).filter(
      (c) => Math.abs(c.x - head.x) + Math.abs(c.y - head.y) > 5
    );
    if (cells.length === 0) cells = emptyCells([food.current]);
    if (cells.length === 0) return;
    const c = cells[rand(cells.length)];
    bonus.current = { x: c.x, y: c.y, until: now + BONUS_MS };
  };

  const burst = (cx: number, cy: number, colors: string[], count: number, speed = 4) => {
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const v = (0.4 + Math.random()) * speed;
      particles.current.push({
        x: cx,
        y: cy,
        vx: Math.cos(a) * v,
        vy: Math.sin(a) * v - 1,
        age: 0,
        life: 420 + rand(380),
        size: 3 + rand(5),
        color: colors[rand(colors.length)],
        grav: 0.12,
      });
    }
  };

  const reset = useCallback(() => {
    snake.current = [
      { x: 9, y: 10 },
      { x: 8, y: 10 },
      { x: 7, y: 10 },
    ];
    prevSnake.current = snake.current.map((p) => ({ ...p }));
    dir.current = { x: 1, y: 0 };
    queue.current = [];
    bonus.current = null;
    particles.current = [];
    floaters.current = [];
    shakeMag.current = 0;
    scoreRef.current = 0;
    fruitsRef.current = 0;
    acc.current = -420;
    placeFood();
    setScore(0);
    setFruits(0);
    setSnakeLen(3);
    setIsNewBest(false);
    setWon(false);
  }, []);

  useEffect(() => {
    reset();
  }, [reset]);

  const interval = () => {
    const d = DIFFS[diffRef.current];
    return Math.max(55, d.base * Math.pow(0.985, fruitsRef.current));
  };

  const commitBest = () => {
    const d = diffRef.current;
    const sc = scoreRef.current;
    if (sc <= bestMapRef.current[d]) return;
    setBestMap((m) => {
      if (sc <= m[d]) return m;
      const next = { ...m, [d]: sc };
      try {
        localStorage.setItem(BEST_KEY, JSON.stringify(next));
      } catch {
        /* noop */
      }
      return next;
    });
  };

  const win = () => {
    if (scoreRef.current > bestMapRef.current[diffRef.current]) setIsNewBest(true);
    commitBest();
    setWon(true);
    sfx.win();
    setPhase("over");
  };

  const die = () => {
    if (phaseRef.current !== "playing") return;
    if (scoreRef.current > bestMapRef.current[diffRef.current]) setIsNewBest(true);
    commitBest();
    shakeMag.current = 18;
    const head = snake.current[0];
    burst(
      (head.x + 0.5) * CELL,
      (head.y + 0.5) * CELL,
      ["#4ade80", "#22c55e", "#a7f3d0", "#f87171"],
      26,
      5
    );
    for (let i = 1; i < snake.current.length; i += 2) {
      const p = snake.current[i];
      burst((p.x + 0.5) * CELL, (p.y + 0.5) * CELL, ["#22c55e", "#166534"], 4, 2.5);
    }
    sfx.die();
    setPhase("over");
  };

  const step = (now: number) => {
    const s = snake.current;
    prevSnake.current = s.map((p) => ({ ...p }));
    const next = queue.current.shift();
    if (next) dir.current = next;
    const d = dir.current;
    const head = { x: s[0].x + d.x, y: s[0].y + d.y };

    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
      die();
      return;
    }

    const ateFood = head.x === food.current.x && head.y === food.current.y;
    const ateBonus = bonus.current !== null && head.x === bonus.current.x && head.y === bonus.current.y;
    const grow = ateFood || ateBonus;
    const body = grow ? s : s.slice(0, -1);
    if (body.some((p) => p.x === head.x && p.y === head.y)) {
      die();
      return;
    }

    s.unshift(head);
    if (!grow) s.pop();

    const mult = DIFFS[diffRef.current].mult;
    if (ateFood) {
      fruitsRef.current += 1;
      const pts = 10 * mult;
      scoreRef.current += pts;
      setScore(scoreRef.current);
      setFruits(fruitsRef.current);
      setSnakeLen(s.length);
      floaters.current.push({
        x: (head.x + 0.5) * CELL,
        y: head.y * CELL,
        text: `+${pts}`,
        color: "#fde047",
        age: 0,
      });
      burst(
        (head.x + 0.5) * CELL,
        (head.y + 0.5) * CELL,
        ["#ef4444", "#f87171", "#fca5a5", "#4ade80"],
        16
      );
      shakeMag.current = Math.max(shakeMag.current, 4);
      sfx.eat();
      if (!placeFood()) {
        win();
        return;
      }
      if (fruitsRef.current % 5 === 0 && !bonus.current) spawnBonus(now);
    }
    if (ateBonus && bonus.current) {
      const pts = 50 * mult;
      scoreRef.current += pts;
      setScore(scoreRef.current);
      setSnakeLen(s.length);
      floaters.current.push({
        x: (head.x + 0.5) * CELL,
        y: head.y * CELL,
        text: `+${pts}`,
        color: "#fbbf24",
        age: 0,
      });
      burst(
        (head.x + 0.5) * CELL,
        (head.y + 0.5) * CELL,
        ["#fbbf24", "#fde047", "#fef3c7"],
        24,
        5
      );
      shakeMag.current = Math.max(shakeMag.current, 6);
      bonus.current = null;
      sfx.bonus();
    }
  };

  /* ---------- ações ---------- */

  const start = useCallback(() => {
    reset();
    setPhase("playing");
    sfx.start();
  }, [reset]);

  const pause = useCallback(() => {
    if (phaseRef.current === "playing") {
      setPhase("paused");
      sfx.pause();
    }
  }, []);

  const resume = useCallback(() => {
    if (phaseRef.current === "paused") {
      setPhase("playing");
      sfx.resume();
    }
  }, []);

  const togglePause = useCallback(() => {
    if (phaseRef.current === "playing") pause();
    else resume();
  }, [pause, resume]);

  const restart = useCallback(() => {
    if (phaseRef.current === "menu") return;
    reset();
    setPhase("playing");
    sfx.start();
  }, [reset]);

  const toMenu = useCallback(() => {
    reset();
    setPhase("menu");
    sfx.click();
  }, [reset]);

  const setDiff = useCallback((d: Diff) => {
    setDiffState(d);
    sfx.click();
  }, []);

  const toggleMute = useCallback(() => {
    setMutedState((m) => !m);
  }, []);

  const setDirection = useCallback((v: Vec) => {
    if (phaseRef.current !== "playing") return;
    const last = queue.current.length > 0 ? queue.current[queue.current.length - 1] : dir.current;
    if (v.x === -last.x && v.y === -last.y) return;
    if (v.x === last.x && v.y === last.y) return;
    if (queue.current.length < 3) queue.current.push(v);
  }, []);

  /* ---------- teclado ---------- */
  useEffect(() => {
    const dirMap: Record<string, Vec> = {
      ArrowUp: { x: 0, y: -1 },
      ArrowDown: { x: 0, y: 1 },
      ArrowLeft: { x: -1, y: 0 },
      ArrowRight: { x: 1, y: 0 },
      w: { x: 0, y: -1 },
      W: { x: 0, y: -1 },
      s: { x: 0, y: 1 },
      S: { x: 0, y: 1 },
      a: { x: -1, y: 0 },
      A: { x: -1, y: 0 },
      d: { x: 1, y: 0 },
      D: { x: 1, y: 0 },
    };
    const onKey = (e: KeyboardEvent) => {
      const k = e.key;
      if (k === " " || k.startsWith("Arrow")) e.preventDefault();
      if (dirMap[k]) {
        setDirection(dirMap[k]);
        return;
      }
      if (k === " ") {
        if (phaseRef.current === "menu") start();
        else if (phaseRef.current === "over") restart();
        else togglePause();
        return;
      }
      if (e.code === "Enter") {
        if (phaseRef.current === "menu") start();
        else if (phaseRef.current === "over") restart();
        else if (phaseRef.current === "paused") resume();
        return;
      }
      if (k === "p" || k === "P" || k === "Escape") {
        if (phaseRef.current === "playing" || phaseRef.current === "paused") togglePause();
        return;
      }
      if (k === "r" || k === "R") {
        restart();
        return;
      }
      if (k === "m" || k === "M") toggleMute();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [setDirection, start, restart, togglePause, toggleMute, resume]);

  /* ---------- pausa automática ---------- */
  useEffect(() => {
    const onHide = () => {
      if (document.hidden) pause();
    };
    const onBlur = () => pause();
    document.addEventListener("visibilitychange", onHide);
    window.addEventListener("blur", onBlur);
    return () => {
      document.removeEventListener("visibilitychange", onHide);
      window.removeEventListener("blur", onBlur);
    };
  }, [pause]);

  /* ---------- loop principal ---------- */
  useEffect(() => {
    const cv = canvasRef.current;
    if (!cv) return;
    const ctx = cv.getContext("2d");
    if (!ctx) return;
    let raf = 0;
    let last = performance.now();

    const frame = (now: number) => {
      let dt = now - last;
      last = now;
      if (dt > 100) dt = 100;

      if (phaseRef.current === "playing") {
        acc.current += dt;
        let guard = 0;
        while (acc.current >= interval() && guard++ < 5) {
          acc.current -= interval();
          step(now);
          if (phaseRef.current !== "playing") break;
        }
        if (bonus.current && now > bonus.current.until) {
          burst(
            (bonus.current.x + 0.5) * CELL,
            (bonus.current.y + 0.5) * CELL,
            ["#fbbf24", "#d6d3d1"],
            10,
            2.5
          );
          bonus.current = null;
        }
      }

      shakeMag.current *= Math.exp(-dt / 110);
      if (shakeMag.current < 0.15) shakeMag.current = 0;

      const iv = interval();
      const ph = phaseRef.current;
      const t = ph === "playing" || ph === "paused" ? Math.min(1, Math.max(0, acc.current / iv)) : 1;

      drawScene(ctx, now, dt, t, {
        snake: snake.current,
        prev: prevSnake.current,
        dir: dir.current,
        food: food.current,
        bonus: bonus.current,
        phase: ph,
        particles: particles.current,
        floaters: floaters.current,
        shake: shakeMag.current,
      });

      raf = requestAnimationFrame(frame);
    };

    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const bestAll = Math.max(bestMap.easy, bestMap.normal, bestMap.hard);
  const level = Math.min(9, 1 + Math.floor(fruits / 4));

  return {
    phase,
    diff,
    score,
    bestMap,
    bestAll,
    bestForDiff: bestMap[diff],
    isNewBest,
    won,
    fruits,
    snakeLen,
    level,
    muted,
    setDiff,
    start,
    pause,
    resume,
    togglePause,
    restart,
    toMenu,
    toggleMute,
    setDirection,
  };
}
