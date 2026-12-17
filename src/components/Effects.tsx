import { useMemo, type CSSProperties } from "react";
import type { Effect } from "../lib/storage";

const r = (a: number, b: number) => a + Math.random() * (b - a);

/** Hoa anh đào rơi: giống hệt bản mẫu (18 cánh, xoay chậm và đung đưa). */
function Petals() {
  const items = useMemo(
    () =>
      Array.from({ length: 18 }, () => {
        const d = r(9, 18), s = r(0.6, 1.3);
        return {
          left: `${r(0, 100)}%`,
          animationDuration: `${d}s,${r(2, 4)}s`,
          animationDelay: `${-r(0, d)}s,0s`,
          width: `${14 * s}px`,
          height: `${11 * s}px`,
        } as CSSProperties;
      }),
    [],
  );
  return (
    <div id="petals" aria-hidden="true">
      {items.map((st, i) => <i key={i} style={st} />)}
    </div>
  );
}

/** Tuyết rơi và/hoặc kim tuyến lấp lánh. */
function Fx({ snow, glitter }: { snow: number; glitter: number }) {
  const flakes = useMemo(
    () =>
      Array.from({ length: snow }, () => {
        const d = r(10, 22), s = r(4, 11);
        return {
          left: `${r(0, 100)}%`,
          width: `${s}px`,
          height: `${s}px`,
          opacity: r(0.55, 0.95),
          animationDuration: `${d}s,${r(3, 6)}s`,
          animationDelay: `${-r(0, d)}s,0s`,
        } as CSSProperties;
      }),
    [snow],
  );
  const glits = useMemo(
    () =>
      Array.from({ length: glitter }, (_, i) => {
        const d = r(8, 16);
        return {
          cls: `glit g${(i % 3) + 1}${i % 4 === 0 ? " dot" : ""}`,
          style: {
            left: `${r(0, 100)}%`,
            animationDuration: `${d}s,${r(0.8, 1.8)}s,${r(0.6, 1.4)}s`,
            animationDelay: `${-r(0, d)}s,${-r(0, 2)}s,${-r(0, 2)}s`,
          } as CSSProperties,
        };
      }),
    [glitter],
  );
  return (
    <div id="fx" aria-hidden="true">
      {flakes.map((st, i) => <i key={"s" + i} className="flake" style={st} />)}
      {glits.map((g, i) => <i key={"g" + i} className={g.cls} style={g.style} />)}
    </div>
  );
}


/** Cá: thân, đuôi, vây, mắt; vẽ hướng sang phải (lật lại khi bơi sang trái). */
export function FishSvg({ body, fin, stripe, size = 46 }: { body: string; fin: string; stripe?: string; size?: number }) {
  return (
    <svg width={size} height={size * 0.62} viewBox="0 0 64 40" aria-hidden="true">
      <path d="M6 20 L-0 6 Q8 12 14 20 Q8 28 0 34Z" fill={fin} />
      <path d="M30 6 Q38 -2 44 8Z M30 34 Q36 42 42 32Z" fill={fin} />
      <ellipse cx="36" cy="20" rx="25" ry="14" fill={body} />
      {stripe && <path d="M28 7 Q24 20 28 33 L33 33 Q29 20 33 7Z M44 8 Q41 20 44 32 L48 31 Q45 20 48 9Z" fill={stripe} opacity=".95" />}
      <circle cx="51" cy="16" r="3.6" fill="#fff" />
      <circle cx="52" cy="16" r="2" fill="#123" />
      <path d="M58 23 Q56 25 54 24" stroke="#123" strokeWidth="1.2" fill="none" strokeLinecap="round" opacity=".6" />
    </svg>
  );
}

const FISH = [
  { body: "#ff8a3d", fin: "#e8661c", stripe: "#fff" }, // cá hề
  { body: "#ffd23f", fin: "#f2b705" }, // cá vàng
  { body: "#3b82f6", fin: "#1e40af", stripe: "#ffd23f" }, // cá đuôi vàng
  { body: "#ff7eb3", fin: "#e05592" },
  { body: "#34d1bf", fin: "#139e8e" },
  { body: "#a78bfa", fin: "#7c5ce0", stripe: "#f5f3ff" },
];


/** Đường sóng lặp lại được (2 lần bề rộng màn hình để trượt vòng). */
function wavePath(period: number, base: number, amp: number, close: boolean) {
  let d = `M0 ${base}`;
  for (let x = 0; x < 2880; x += period) {
    // ngọn sóng hơi nghiêng về phía trước như sóng sắp vỗ
    d += ` C${x + period * 0.22} ${base - amp * 0.2} ${x + period * 0.32} ${base - amp} ${x + period * 0.5} ${base - amp}`;
    d += ` C${x + period * 0.62} ${base - amp} ${x + period * 0.7} ${base - amp * 0.35} ${x + period * 0.78} ${base - amp * 0.1}`;
    d += ` C${x + period * 0.86} ${base + amp * 0.12} ${x + period * 0.94} ${base + amp * 0.08} ${x + period} ${base}`;
  }
  return close ? d + " V240 H0Z" : d;
}
const WAVES = [
  { period: 480, base: 70, amp: 34, top: "#3a8fd0", bot: "#1b5f9e", dark: ["#1d5a8c", "#0b2f52"] },
  { period: 620, base: 105, amp: 40, top: "#2fa4e0", bot: "#1673b8", dark: ["#1a6a9e", "#0a3558"] },
  { period: 720, base: 140, amp: 44, top: "#48c0ec", bot: "#1d8fd0", dark: ["#1f82b4", "#0c3f63"] },
  { period: 960, base: 176, amp: 40, top: "#7fdcf5", bot: "#2aa8dd", dark: ["#2a9cc8", "#0f4b70"] },
];
/** Một lớp sóng: lớp sau đậm và chậm, lớp trước sáng và nhanh, có bọt trắng trên ngọn → cảm giác 3D. */
function Wave({ layer }: { layer: number }) {
  const w = WAVES[layer];
  const id = `wg${layer}`;
  return (
    <svg className={`wl wl${layer}`} viewBox="0 0 2880 240" preserveAspectRatio="none" aria-hidden="true">
      <defs>
        <linearGradient id={id} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0" className="wtop" style={{ ["--l" as string]: w.top, ["--d" as string]: w.dark[0] }} />
          <stop offset="1" className="wbot" style={{ ["--l" as string]: w.bot, ["--d" as string]: w.dark[1] }} />
        </linearGradient>
      </defs>
      <path d={wavePath(w.period, w.base, w.amp, true)} fill={`url(#${id})`} />
      <path className="foam" d={wavePath(w.period, w.base, w.amp, false)} />
    </svg>
  );
}

/** Biển cả: cá bơi, bong bóng, sứa, rong biển và sóng ở đáy. */
function Ocean() {
  const fish = useMemo(
    () =>
      Array.from({ length: 8 }, (_, i) => {
        const d = r(22, 42);
        return {
          c: FISH[i % FISH.length],
          size: r(30, 60),
          left: i % 2 === 0, // bơi sang trái hay phải
          style: { top: `${r(14, 84)}%`, animationDuration: `${d}s,${r(2.5, 4.5)}s`, animationDelay: `${-r(0, d)}s,0s` } as CSSProperties,
        };
      }),
    [],
  );
  const bubbles = useMemo(
    () =>
      Array.from({ length: 18 }, () => {
        const d = r(8, 16), s = r(5, 16);
        return { left: `${r(0, 100)}%`, width: `${s}px`, height: `${s}px`, animationDuration: `${d}s,${r(2, 4)}s`, animationDelay: `${-r(0, d)}s,0s` } as CSSProperties;
      }),
    [],
  );
  const weeds = useMemo(
    () => Array.from({ length: 9 }, (_, i) => ({ left: `${i * 11.5 + r(-3, 3)}%`, height: `${r(70, 150)}px`, animationDuration: `${r(4, 7)}s`, animationDelay: `${-r(0, 5)}s` }) as CSSProperties),
    [],
  );
  return (
    <div id="sea" aria-hidden="true">
      <div className="sea-rays" />
      {bubbles.map((st, i) => <i key={"b" + i} className="bub" style={st} />)}
      {fish.map((f, i) => (
        <span key={"f" + i} className={"fish" + (f.left ? " rtl" : "")} style={f.style}>
          <FishSvg body={f.c.body} fin={f.c.fin} stripe={f.c.stripe} size={f.size} />
        </span>
      ))}
      <span className="jelly j1" />
      <span className="jelly j2" />
      <Wave layer={0} />
      <Wave layer={1} />
      {weeds.map((st, i) => <i key={"w" + i} className={"weed" + (i % 3 === 1 ? " w2" : "")} style={st} />)}
      <Wave layer={2} />
      <Wave layer={3} />
    </div>
  );
}

export function Effects({ effect }: { effect: Effect }) {
  if (effect === "sakura") return <Petals />;
  if (effect === "ocean") return <Ocean />;
  if (effect === "snow") return <Fx snow={32} glitter={0} />;
  if (effect === "glitter") return <Fx snow={0} glitter={26} />;
  if (effect === "snowGlitter") return <Fx snow={24} glitter={16} />;
  return null;
}

export const EFFECTS: [Effect, string][] = [
  ["sakura", "🌸 Hoa anh đào"],
  ["ocean", "🐠 Biển cả"],
  ["snow", "❄️ Tuyết rơi"],
  ["glitter", "✨ Kim tuyến"],
  ["snowGlitter", "❄️✨ Tuyết + kim tuyến"],
  ["off", "Tắt"],
];
