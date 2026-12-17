import { FishSvg } from "./Effects";
import type { Skin } from "../lib/storage";
/** Hoa anh đào 5 cánh, mỗi cánh có khía ở đầu. */
export function Blossom({ size = 30 }: { size?: number }) {
  const petal = "M0 0 C-7 -5 -10 -13 -6 -20 L0 -16.5 L6 -20 C10 -13 7 -5 0 0Z";
  return (
    <svg width={size} height={size} viewBox="-24 -24 48 48" aria-hidden="true" className="blossom">
      {[0, 72, 144, 216, 288].map((r) => (
        <path key={r} d={petal} transform={`rotate(${r})`} fill="#f6a5c3" stroke="#e2588a" strokeWidth="1.6" strokeLinejoin="round" />
      ))}
      <circle r="4" fill="#e2588a" />
      <circle r="1.6" fill="#fff6c8" />
    </svg>
  );
}

export function Logo({ skin = "sakura" }: { skin?: Skin }) {
  return (
    <span className="logo">
      {skin === "ocean" ? <span className="logo-fish"><FishSvg body="#ff8a3d" fin="#e8661c" stripe="#fff" size={34} /></span> : <Blossom />}
      <span className="logo-t">
        <b>Umi</b>
        <small>Học tiếng Nhật N2</small>
      </span>
    </span>
  );
}
