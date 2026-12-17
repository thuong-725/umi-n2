import { Fragment, useEffect, useState, type ReactNode } from "react";
import { speak, useSpeech } from "../lib/speech";
import { useProgress } from "../lib/progressStore";
import { isKana, type Lang, type Tri, type Word } from "../lib/types";

export const LANG_LABEL: Record<Lang, string> = { vi: "VI", en: "EN", zh: "中" };

/** Nút 🔊: tự ẩn nếu máy không có giọng tiếng Nhật. */
export function Speak({ text, small, label = "Nghe" }: { text: string; small?: boolean; label?: string }) {
  const { available } = useSpeech();
  if (!available) return null;
  return (
    <button
      type="button"
      className={"spk" + (small ? " sm" : "")}
      aria-label={label}
      title={label}
      onClick={(e) => {
        e.stopPropagation();
        speak(text);
      }}
    >
      🔊
    </button>
  );
}

/** Kanji + cách đọc + Hán Việt. */
export function WordHead({ w, withSpeak = true }: { w: Word; withSpeak?: boolean }) {
  return (
    <div className="wc">
      <span className="kj">{w.word}</span>
      {!isKana(w) && <span className="rd">{w.reading}</span>}
      {w.hanViet && <span className="hv">{w.hanViet}</span>}
      {w.pos && <span className="hv">· {w.pos}</span>}
      {withSpeak && <Speak text={w.reading} small label={`Nghe ${w.word}`} />}
    </div>
  );
}

/** Cả 3 nghĩa VI / EN / 中, thu gọn được. Ngôn ngữ chính hiện trước. */
export function TriMeaning({ m, ex, open = true }: { m: Tri; ex?: Tri; open?: boolean }) {
  const { settings } = useProgress();
  const order: Lang[] = [settings.lang, ...(["vi", "en", "zh"] as Lang[]).filter((l) => l !== settings.lang)];
  return (
    <details className="tri" open={open} onClick={(e) => e.stopPropagation()}>
      <summary>▸ Nghĩa VI / EN / 中</summary>
      <dl>
        {order.map((l) => (
          <Fragment key={l}>
            <dt>{LANG_LABEL[l]}</dt>
            <dd>
              {m[l]}
              {ex && <div className="vi">{ex[l]}</div>}
            </dd>
          </Fragment>
        ))}
      </dl>
    </details>
  );
}

/** Câu ví dụ, tô màu phần ứng với chỗ trống. */
export function Example({ ja, blank }: { ja: string; blank: string }) {
  const i = blank.indexOf("＿＿");
  const pre = blank.slice(0, i), post = blank.slice(i + 2);
  const mid = ja.slice(pre.length, ja.length - post.length);
  return (
    <div className="exrow">
      <p className="ex">
        {pre}
        <mark>{mid}</mark>
        {post}
      </p>
      <Speak text={ja} small label="Nghe câu ví dụ" />
    </div>
  );
}

/** Thẻ đầy đủ thông tin một từ (lời giải, mặt sau flashcard). */
export function WordDetail({ w, open = true }: { w: Word; open?: boolean }) {
  const { settings } = useProgress();
  return (
    <>
      <WordHead w={w} />
      <div className="mean">{w.meaning[settings.lang]}</div>
      <Example ja={w.example.ja} blank={w.example.blank} />
      <p className="vi">{w.example[settings.lang]}</p>
      <TriMeaning m={w.meaning} ex={{ vi: w.example.vi, en: w.example.en, zh: w.example.zh }} open={open} />
    </>
  );
}

export type Part = "all" | "unk" | "weak" | number;

/** Chọn nhóm từ: các nhóm ~15 từ + Tất cả / Chưa thuộc / Từ hay sai. */
export function PartPicker({
  groups, extra, value, onChange, total, label,
}: {
  groups: { from: string; to: string }[];
  extra: [Part, string][];
  value: Part;
  onChange: (p: Part) => void;
  total: number;
  label?: (g: { from: string; to: string }) => string;
}) {
  return (
    <div className="chips">
      {extra.map(([k, t]) => (
        <button key={String(k)} className="chip" aria-pressed={value === k} onClick={() => onChange(k)}>
          {t}
        </button>
      ))}
      {groups.length > 1 &&
        groups.map((g, i) => (
          <button key={i} className="chip" aria-pressed={value === i} onClick={() => onChange(i)}>
            {label ? label(g) : `${g.from}–${g.to}`}
          </button>
        ))}
      <button className="chip" aria-pressed={value === "all"} onClick={() => onChange("all")}>
        Tất cả ({total})
      </button>
    </div>
  );
}

export function Chips<T extends string | number>({ items, value, onChange }: { items: [T, ReactNode][]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="chips">
      {items.map(([k, t]) => (
        <button key={String(k)} className="chip" aria-pressed={value === k} onClick={() => onChange(k)}>
          {t}
        </button>
      ))}
    </div>
  );
}

export function BackBar({ onBack, right }: { onBack: () => void; right?: ReactNode }) {
  return (
    <div className="bar-top">
      <button className="back" onClick={onBack}>← Quay lại</button>
      {right && <span className="score">{right}</span>}
    </div>
  );
}

/* ---- toast ---- */
let pushToast: (t: string) => void = () => {};
export const toast = (t: string) => pushToast(t);
export function Toast() {
  const [msg, setMsg] = useState<string | null>(null);
  useEffect(() => {
    let h: ReturnType<typeof setTimeout>;
    pushToast = (t) => {
      setMsg(t);
      clearTimeout(h);
      h = setTimeout(() => setMsg(null), 2600);
    };
    return () => clearTimeout(h);
  }, []);
  return msg ? <div className="toast" role="status">{msg}</div> : null;
}

/** Gắn phím tắt cho màn hình đang mở. */
export function useKeys(handler: (e: KeyboardEvent) => void, deps: unknown[]) {
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey) return;
      const t = e.target as HTMLElement;
      if (t && (t.tagName === "INPUT" || t.tagName === "SELECT" || t.tagName === "TEXTAREA")) return;
      handler(e);
    };
    document.addEventListener("keydown", h);
    return () => document.removeEventListener("keydown", h);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
}
