import { useEffect, useState } from "react";

export type KanjiWord = { w: string; r: string; vi: string };
export type Kanji = {
  char: string;
  chapter: number;
  lesson: number;
  hanViet: string | null;
  on: string[];
  kun: string[];
  meaning: { vi: string; en: string };
  words: KanjiWord[];
};

/** Khoá tiến độ "đã thuộc" của một chữ Kanji. */
export const kanjiKey = (c: string) => `kj-${c}`;

let cache: Kanji[] | null = null;
let pending: Promise<Kanji[]> | null = null;

/** Dữ liệu Kanji chỉ dùng ở trang Kanji nên được tải riêng, không làm nặng lần mở app đầu tiên. */
export function loadKanji(): Promise<Kanji[]> {
  if (cache) return Promise.resolve(cache);
  pending ??= import("./kanji.json").then((m) => (cache = m.default as Kanji[]));
  return pending;
}

export function useKanji(): { list: Kanji[] | null; error: boolean; retry: () => void } {
  const [list, setList] = useState<Kanji[] | null>(cache);
  const [error, setError] = useState(false);
  const [tick, setTick] = useState(0);
  useEffect(() => {
    if (cache) return;
    let live = true;
    loadKanji().then(
      (k) => live && setList(k),
      () => {
        pending = null;
        if (live) setError(true);
      },
    );
    return () => {
      live = false;
    };
  }, [tick]);
  return { list, error, retry: () => { setError(false); setTick((t) => t + 1); } };
}
