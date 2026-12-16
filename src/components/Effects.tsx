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

export function Effects({ effect }: { effect: Effect }) {
  if (effect === "sakura") return <Petals />;
  if (effect === "snow") return <Fx snow={32} glitter={0} />;
  if (effect === "glitter") return <Fx snow={0} glitter={26} />;
  if (effect === "snowGlitter") return <Fx snow={24} glitter={16} />;
  return null;
}

export const EFFECTS: [Effect, string][] = [
  ["sakura", "🌸 Hoa anh đào"],
  ["snow", "❄️ Tuyết rơi"],
  ["glitter", "✨ Kim tuyến"],
  ["snowGlitter", "❄️✨ Tuyết + kim tuyến"],
  ["off", "Tắt"],
];
