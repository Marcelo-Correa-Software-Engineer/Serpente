import { useRef, type ReactNode, type TouchEvent as ReactTouchEvent } from "react";
import { BOARD_PX, DIFFS, useSnakeGame, type Diff, type Vec } from "./game/useSnakeGame";

/* ---------------- ícones (SVG inline) ---------------- */

function Icon({ d, size = 18, className = "" }: { d: string; size?: number; className?: string }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" className={className} aria-hidden>
      <path d={d} />
    </svg>
  );
}

const P = {
  play: "M8 5v14l11-7z",
  pause: "M6 5h4v14H6zM14 5h4v14h-4z",
  restart:
    "M17.65 6.35A7.95 7.95 0 0 0 12 4a8 8 0 1 0 7.73 10h-2.08A6 6 0 1 1 12 6c1.66 0 3.14.69 4.22 1.78L13 11h7V4l-2.35 2.35z",
  home: "M10 20v-6h4v6h5v-8h3L12 3 2 12h3v8z",
  sound:
    "M3 9v6h4l5 5V4L7 9H3zm13.5 3a4.5 4.5 0 0 0-2.5-4.03v8.05A4.47 4.47 0 0 0 16.5 12zM14 3.23v2.06c2.89.86 5 3.54 5 6.71s-2.11 5.85-5 6.71v2.06c4.01-.91 7-4.49 7-8.77s-2.99-7.86-7-8.77z",
  mute: "M3 9v6h4l5 5V4L7 9H3zm13.59 3l2.7-2.71-1.41-1.41-2.71 2.7-2.7-2.7-1.42 1.41 2.71 2.71-2.71 2.7 1.42 1.42 2.7-2.71 2.71 2.7 1.41-1.41-2.7-2.7z",
  crown: "M5 16L3 6l5.5 4L12 4l3.5 6L21 6l-2 10H5zm0 2h14v2H5v-2z",
  bolt: "M11 21l1-7H7l6-11-1 7h5l-6 11z",
  star: "M12 2l2.9 6.6 7.1.6-5.4 4.7 1.6 7-6.2-3.7-6.2 3.7 1.6-7L2 9.2l7.1-.6z",
  chevUp: "M12 8l-6 6 1.4 1.4L12 10.8l4.6 4.6L18 14z",
  apple: "M12 6c-3 0-6 2.2-6 6.4C6 16.8 8.7 21 12 21s6-4.2 6-8.6C18 8.2 15 6 12 6zm1-1.2c0-1.5 1-2.6 2.4-2.8-.1 1.5-1 2.6-2.4 2.8z",
};

function SnakeLogo({ size = 40 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" aria-hidden>
      <path
        d="M15 37h16a7 7 0 0 0 0-14H17a6 6 0 0 1 0-12h14"
        fill="none"
        stroke="#166534"
        strokeWidth="10"
        strokeLinecap="round"
      />
      <path
        d="M15 37h16a7 7 0 0 0 0-14H17a6 6 0 0 1 0-12h14"
        fill="none"
        stroke="#4ade80"
        strokeWidth="6"
        strokeLinecap="round"
      />
      <path d="M9.5 39.5l-4 2M9.5 39.5l-2.6 3.8" stroke="#f87171" strokeWidth="2" strokeLinecap="round" fill="none" />
      <circle cx="15" cy="37" r="6.5" fill="#22c55e" stroke="#166534" strokeWidth="2.5" />
      <circle cx="13.4" cy="35.4" r="1.7" fill="#052e16" />
    </svg>
  );
}

/* ---------------- pequenos blocos de UI ---------------- */

function Kbd({ children }: { children: ReactNode }) {
  return <span className="key">{children}</span>;
}

function Fireflies() {
  const flies = [
    { l: "6%", t: "18%", d: "0s", s: 6 },
    { l: "12%", t: "72%", d: "1.2s", s: 5 },
    { l: "22%", t: "38%", d: "2.1s", s: 4 },
    { l: "34%", t: "86%", d: "0.6s", s: 5 },
    { l: "58%", t: "12%", d: "1.8s", s: 4 },
    { l: "72%", t: "80%", d: "0.3s", s: 6 },
    { l: "84%", t: "30%", d: "2.6s", s: 5 },
    { l: "92%", t: "64%", d: "1.5s", s: 4 },
    { l: "45%", t: "6%", d: "3s", s: 4 },
  ];
  return (
    <div className="pointer-events-none absolute inset-0 z-0 overflow-hidden" aria-hidden>
      {flies.map((f, i) => (
        <span
          key={i}
          className="firefly"
          style={{ left: f.l, top: f.t, width: f.s, height: f.s, animationDelay: f.d }}
        />
      ))}
    </div>
  );
}

function Overlay({ children, delay = false }: { children: ReactNode; delay?: boolean }) {
  return (
    <div
      className={`overlay-fade absolute inset-0 z-20 flex items-center justify-center rounded-[18px] bg-[#03180fd9] p-3 backdrop-blur-[2px] ${
        delay ? "anim-delay" : ""
      }`}
    >
      <div
        className={`panel-rise w-full max-w-[340px] rounded-2xl border-2 border-[#2f6b4a] bg-[#0b3424] px-5 py-6 text-center shadow-[0_24px_70px_rgba(0,0,0,0.55)] ${
          delay ? "anim-delay" : ""
        }`}
      >
        {children}
      </div>
    </div>
  );
}

function BtnPrimary({
  onClick,
  children,
  className = "",
}: {
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`font-display inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#b45309] bg-gradient-to-b from-[#fde047] to-[#fbbf24] px-6 py-3 text-lg tracking-wide text-[#231a02] shadow-[0_10px_24px_rgba(251,191,36,0.25)] transition hover:brightness-105 active:translate-y-0.5 active:border-b-2 ${className}`}
    >
      {children}
    </button>
  );
}

function BtnSecondary({
  onClick,
  children,
  className = "",
}: {
  onClick: () => void;
  children: ReactNode;
  className?: string;
}) {
  return (
    <button
      onClick={onClick}
      className={`font-display inline-flex w-full items-center justify-center gap-2 rounded-xl border-b-4 border-[#052e16] bg-[#14532d] px-5 py-2.5 text-base tracking-wide text-[#d9f99d] transition hover:bg-[#166534] active:translate-y-0.5 active:border-b-2 ${className}`}
    >
      {children}
    </button>
  );
}

function Chip({
  label,
  children,
  className = "",
}: {
  label: string;
  children: ReactNode;
  className?: string;
}) {
  return (
    <div
      className={`flex flex-col items-end rounded-lg border border-[#1c4a35] bg-[#0a3123] px-2.5 py-1 leading-none ${className}`}
    >
      <span className="text-[9px] font-black tracking-[0.14em] text-[#7fc797]">{label}</span>
      {children}
    </div>
  );
}

/* ---------------- componente principal ---------------- */

const FIREFLY_NOTE = "Deslize no tabuleiro ou use o direcional";

export default function App() {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const g = useSnakeGame(canvasRef);
  const touchStart = useRef<{ x: number; y: number } | null>(null);

  const onTouchStart = (e: ReactTouchEvent) => {
    const t = e.touches[0];
    touchStart.current = { x: t.clientX, y: t.clientY };
  };
  const onTouchMove = (e: ReactTouchEvent) => {
    const s = touchStart.current;
    if (!s) return;
    const t = e.touches[0];
    const dx = t.clientX - s.x;
    const dy = t.clientY - s.y;
    if (Math.abs(dx) < 24 && Math.abs(dy) < 24) return;
    if (Math.abs(dx) > Math.abs(dy)) g.setDirection({ x: Math.sign(dx), y: 0 });
    else g.setDirection({ x: 0, y: Math.sign(dy) });
    touchStart.current = { x: t.clientX, y: t.clientY };
  };

  const dpad = (v: Vec) => () => g.setDirection(v);

  const dpadBtn =
    "grid h-12 place-items-center rounded-xl border border-[#1c4a35] bg-[#0a3123] text-[#bef264] transition active:scale-90 active:bg-[#1b5e3f] touch-none select-none";

  return (
    <div className="page-bg relative flex min-h-dvh flex-col overflow-x-clip">
      <Fireflies />

      {/* ---------- HUD ---------- */}
      <header className="relative z-10 flex h-14 items-center justify-between gap-2 border-b border-[#1c4a35] bg-[#082b1f]/90 px-3 sm:px-5">
        <div className="flex min-w-0 items-center gap-2">
          <span className="logo-bob shrink-0">
            <SnakeLogo size={34} />
          </span>
          <span className="font-display title-shadow text-xl tracking-wide text-[#bef264]">SERPENTE</span>
          <span className="mt-1 hidden text-[11px] font-bold text-[#7fc797] md:inline">jogo da cobrinha</span>
        </div>

        <div className="flex items-center gap-1.5 sm:gap-2">
          <Chip label="PONTOS">
            <span key={g.score} className="score-pop font-display text-lg text-[#fde047]">
              {g.score}
            </span>
          </Chip>
          <Chip label="RECORDE" className="hidden sm:flex">
            <span className="font-display flex items-center gap-1 text-lg text-[#a7f3d0]">
              <Icon d={P.crown} size={13} className="text-[#fbbf24]" />
              {g.bestAll}
            </span>
          </Chip>
          <Chip label="NÍVEL" className="hidden sm:flex">
            <span className="font-display flex items-center gap-0.5 text-lg text-[#fdba74]">
              <Icon d={P.bolt} size={13} className="text-[#fb923c]" />
              {g.level}
            </span>
          </Chip>
          <Chip label="MODO">
            <span className="font-display flex items-center gap-1.5 text-sm" style={{ color: DIFFS[g.diff].color }}>
              <span className="inline-block h-2 w-2 rounded-full" style={{ background: DIFFS[g.diff].color }} />
              {DIFFS[g.diff].label}
            </span>
          </Chip>

          <button
            onClick={g.toggleMute}
            aria-label={g.muted ? "Ativar som" : "Silenciar"}
            className="grid h-9 w-9 place-items-center rounded-lg border border-[#1c4a35] bg-[#0a3123] text-[#bef264] transition hover:bg-[#124531] active:scale-90"
          >
            <Icon d={g.muted ? P.mute : P.sound} size={18} />
          </button>
          <button
            onClick={g.togglePause}
            disabled={g.phase !== "playing" && g.phase !== "paused"}
            aria-label={g.phase === "paused" ? "Continuar" : "Pausar"}
            className="grid h-9 w-9 place-items-center rounded-lg border border-[#1c4a35] bg-[#0a3123] text-[#bef264] transition hover:bg-[#124531] active:scale-90 disabled:cursor-not-allowed disabled:opacity-35"
          >
            <Icon d={g.phase === "paused" ? P.play : P.pause} size={18} />
          </button>
        </div>
      </header>

      {/* ---------- área de jogo ---------- */}
      <main className="relative z-10 flex flex-1 flex-col items-center justify-center gap-3 px-3 py-4">
        <div
          className="relative w-[max(230px,min(92vw,540px,calc(100dvh-330px)))] touch-none select-none"
          onTouchStart={onTouchStart}
          onTouchMove={onTouchMove}
          onContextMenu={(e) => e.preventDefault()}
        >
          <div className="rounded-[20px] border border-[#2f6b4a] bg-gradient-to-b from-[#1d5c3c] to-[#0e3b25] p-2 shadow-[0_18px_50px_rgba(0,0,0,0.5),inset_0_1px_0_rgba(255,255,255,0.15)] sm:p-2.5">
            <canvas ref={canvasRef} width={BOARD_PX} height={BOARD_PX} className="block w-full rounded-[12px]" />
          </div>

          {/* ----- tela inicial ----- */}
          {g.phase === "menu" && (
            <Overlay>
              <div className="mb-1 flex justify-center">
                <SnakeLogo size={64} />
              </div>
              <h1 className="font-display title-shadow text-4xl tracking-wide text-[#bef264]">SERPENTE</h1>
              <p className="mb-4 mt-1 text-sm font-semibold text-[#9fd8b4]">O clássico do jardim, repaginado.</p>

              <p className="mb-1.5 text-[10px] font-black tracking-[0.2em] text-[#7fc797]">DIFICULDADE</p>
              <div className="mb-2 grid grid-cols-3 gap-1 rounded-xl border border-[#1c4a35] bg-[#082b1f] p-1">
                {(Object.keys(DIFFS) as Diff[]).map((k) => {
                  const sel = g.diff === k;
                  return (
                    <button
                      key={k}
                      onClick={() => g.setDiff(k)}
                      className={`flex flex-col items-center gap-0.5 rounded-lg px-1 py-2 transition ${
                        sel
                          ? "bg-gradient-to-b from-[#fde047] to-[#fbbf24] text-[#231a02] shadow-md"
                          : "text-[#9fd8b4] hover:bg-white/5"
                      }`}
                    >
                      <span className="font-display text-sm leading-none">{DIFFS[k].label}</span>
                      <span className="flex gap-0.5">
                        {[0, 1, 2].map((i) => (
                          <span
                            key={i}
                            className={`h-1.5 w-1.5 rounded-full ${sel ? "bg-[#231a02]" : "bg-[#2f6b4a]"}`}
                            style={sel && i >= DIFFS[k].dots ? { opacity: 0.25 } : undefined}
                          />
                        ))}
                      </span>
                      <span className="text-[10px] font-bold leading-none opacity-80">×{DIFFS[k].mult} pts</span>
                    </button>
                  );
                })}
              </div>
              <p className="mb-3 text-xs font-semibold italic text-[#7fc797]">
                “{DIFFS[g.diff].hint}” · a velocidade aumenta conforme você come
              </p>

              <p className="mb-4 flex items-center justify-center gap-1.5 text-sm font-bold text-[#a7f3d0]">
                <Icon d={P.crown} size={15} className="text-[#fbbf24]" />
                Recorde no modo {DIFFS[g.diff].label}: <span className="font-display text-[#fde047]">{g.bestForDiff}</span>
              </p>

              <BtnPrimary onClick={g.start}>
                <Icon d={P.play} size={20} /> JOGAR
              </BtnPrimary>

              <div className="kbd-hints mt-4 flex flex-wrap items-center justify-center gap-x-3 gap-y-1.5 text-[11px] font-bold text-[#7fc797]">
                <span>
                  <Kbd>↑</Kbd>
                  <Kbd>↓</Kbd>
                  <Kbd>←</Kbd>
                  <Kbd>→</Kbd> mover
                </span>
                <span>
                  <Kbd>ESPAÇO</Kbd> pausar
                </span>
                <span>
                  <Kbd>ENTER</Kbd> começar
                </span>
              </div>
              <p className="touch-hints mt-4 items-center justify-center text-[11px] font-bold text-[#7fc797]">
                {FIREFLY_NOTE}
              </p>
            </Overlay>
          )}

          {/* ----- pausa ----- */}
          {g.phase === "paused" && (
            <Overlay>
              <h2 className="font-display title-shadow text-3xl tracking-wide text-[#fde047]">PAUSADO</h2>
              <p className="mb-5 mt-1 text-sm font-semibold text-[#9fd8b4]">
                Pontos até agora: <span className="font-display text-[#fde047]">{g.score}</span>
              </p>
              <div className="flex flex-col gap-2.5">
                <BtnPrimary onClick={g.resume}>
                  <Icon d={P.play} size={20} /> CONTINUAR
                </BtnPrimary>
                <BtnSecondary onClick={g.restart}>
                  <Icon d={P.restart} size={18} /> RECOMEÇAR
                </BtnSecondary>
                <BtnSecondary onClick={g.toMenu}>
                  <Icon d={P.home} size={18} /> MENU
                </BtnSecondary>
              </div>
              <p className="kbd-hints mt-4 text-[11px] font-bold text-[#7fc797]">
                <Kbd>ESPAÇO</Kbd> para continuar
              </p>
            </Overlay>
          )}

          {/* ----- fim de jogo ----- */}
          {g.phase === "over" && (
            <Overlay delay>
              {g.isNewBest && (
                <div className="badge-pulse mx-auto mb-3 inline-flex items-center gap-1.5 rounded-full border-2 border-[#fde047] bg-[#fbbf24] px-3 py-1 text-[#231a02]">
                  <Icon d={P.star} size={14} />
                  <span className="font-display text-xs tracking-wider">NOVO RECORDE!</span>
                </div>
              )}
              <h2
                className={`font-display title-shadow text-3xl tracking-wide ${
                  g.won ? "text-[#bef264]" : "text-[#fca5a5]"
                }`}
              >
                {g.won ? "VOCÊ VENCEU!" : "FIM DE JOGO"}
              </h2>
              <p className="mt-1 text-xs font-bold text-[#9fd8b4]">
                {g.won ? "O jardim inteiro foi explorado!" : "A serpente bateu na cerca…"}
              </p>

              <p className="font-display mt-4 text-6xl leading-none text-[#fde047]">{g.score}</p>
              <p className="mt-1 text-[10px] font-black tracking-[0.25em] text-[#7fc797]">PONTOS</p>

              <div className="mx-auto mt-4 grid max-w-[260px] grid-cols-3 gap-2 text-center">
                <div className="rounded-lg border border-[#1c4a35] bg-[#082b1f] py-2">
                  <p className="font-display text-lg text-[#a7f3d0]">{g.bestForDiff}</p>
                  <p className="text-[9px] font-black tracking-widest text-[#7fc797]">RECORDE</p>
                </div>
                <div className="rounded-lg border border-[#1c4a35] bg-[#082b1f] py-2">
                  <p className="font-display text-lg text-[#fca5a5]">{g.fruits}</p>
                  <p className="text-[9px] font-black tracking-widest text-[#7fc797]">FRUTAS</p>
                </div>
                <div className="rounded-lg border border-[#1c4a35] bg-[#082b1f] py-2">
                  <p className="font-display text-lg text-[#bef264]">{g.snakeLen}</p>
                  <p className="text-[9px] font-black tracking-widest text-[#7fc797]">TAMANHO</p>
                </div>
              </div>

              <div className="mt-5 flex flex-col gap-2.5">
                <BtnPrimary onClick={g.restart}>
                  <Icon d={P.restart} size={20} /> JOGAR DE NOVO
                </BtnPrimary>
                <BtnSecondary onClick={g.toMenu}>
                  <Icon d={P.home} size={18} /> MENU
                </BtnSecondary>
              </div>
              <p className="kbd-hints mt-4 text-[11px] font-bold text-[#7fc797]">
                <Kbd>ESPAÇO</Kbd> ou <Kbd>ENTER</Kbd> para jogar de novo
              </p>
            </Overlay>
          )}
        </div>

        {/* ----- direcional (toque) ----- */}
        <div className="dpad w-48 grid-cols-3 gap-1.5" onContextMenu={(e) => e.preventDefault()}>
          <span />
          <button className={dpadBtn} onPointerDown={dpad({ x: 0, y: -1 })} aria-label="Cima">
            <Icon d={P.chevUp} size={24} />
          </button>
          <span />
          <button className={dpadBtn} onPointerDown={dpad({ x: -1, y: 0 })} aria-label="Esquerda">
            <Icon d={P.chevUp} size={24} className="-rotate-90" />
          </button>
          <button
            className={`${dpadBtn} !bg-[#124531] text-[#fde047]`}
            onPointerDown={() => g.togglePause()}
            aria-label="Pausar ou continuar"
          >
            <Icon d={g.phase === "paused" ? P.play : P.pause} size={20} />
          </button>
          <button className={dpadBtn} onPointerDown={dpad({ x: 1, y: 0 })} aria-label="Direita">
            <Icon d={P.chevUp} size={24} className="rotate-90" />
          </button>
          <span />
          <button className={dpadBtn} onPointerDown={dpad({ x: 0, y: 1 })} aria-label="Baixo">
            <Icon d={P.chevUp} size={24} className="rotate-180" />
          </button>
          <span />
        </div>

        {/* ----- dicas de teclado ----- */}
        <div className="kbd-hints z-10 flex flex-wrap items-center justify-center gap-x-4 gap-y-1 text-[12px] font-bold text-[#9fd8b4]">
          <span>
            <Kbd>↑</Kbd>
            <Kbd>↓</Kbd>
            <Kbd>←</Kbd>
            <Kbd>→</Kbd> ou <Kbd>WASD</Kbd> mover
          </span>
          <span>
            <Kbd>ESPAÇO</Kbd> pausar
          </span>
          <span>
            <Kbd>R</Kbd> reiniciar
          </span>
          <span>
            <Kbd>M</Kbd> som
          </span>
        </div>
        <p className="touch-hints items-center justify-center gap-1 text-[12px] font-bold text-[#9fd8b4]">
          <Icon d={P.apple} size={14} className="text-[#f87171]" />
          {FIREFLY_NOTE}
        </p>
      </main>
    </div>
  );
}
