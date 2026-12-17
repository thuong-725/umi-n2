import { describe, expect, it } from "vitest";
import { pickDistractors, requeue, pickType, type QType } from "./quiz";
import { review, dueIds, INTERVALS } from "./leitner";
import { migrate, loadProgress, STORAGE_KEY, CURRENT_VERSION } from "./storage";
import { addDays } from "./util";
import { isKana, type Word } from "./types";
import { ALL_WORDS, CONFUSABLES } from "../data";

const w = (id: string, word: string, reading: string, vi: string, group = "g", extra: Partial<Word> = {}): Word => ({
  id, lesson: 1, no: 1, word, reading, hanViet: null, group,
  meaning: { vi, en: vi + "-en", zh: vi + "-zh" },
  example: { ja: word, blank: "＿＿", vi: "", en: "", zh: "" },
  ...extra,
});

let seed = 1;
const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);

describe("pickDistractors", () => {
  const target = w("a", "才能", "さいのう", "tài năng");
  const pool = [
    target,
    w("b", "能力", "のうりょく", "năng lực"),
    w("c", "長所", "ちょうしょ", "tài năng"), // trùng nghĩa
    w("d", "しわ", "しわ", "nếp nhăn"), // chỉ kana
    w("e", "斎能", "さいのう", "khác"), // đồng âm
    w("f", "個性", "こせい", "cá tính", "other"),
    w("g", "遺伝", "いでん", "di truyền", "other"),
    w("h", "動作", "どうさ", "động tác", "other"),
  ];
  const conf: [string, string][] = [["才能", "能力"]];

  it("không trả về đáp án trùng nghĩa với đáp án đúng hay trùng nhau", () => {
    for (let i = 0; i < 30; i++) {
      const d = pickDistractors(target, "mean", pool, { lang: "vi", confusables: conf, rnd });
      expect(d).toHaveLength(3);
      expect(d.map((x) => x.meaning.vi)).not.toContain("tài năng");
      expect(new Set(d.map((x) => x.meaning.vi)).size).toBe(3);
      expect(d.map((x) => x.id)).not.toContain("a");
    }
  });

  it("dạng tình huống: không lấy cặp dễ nhầm", () => {
    for (let i = 0; i < 30; i++) {
      const d = pickDistractors(target, "ctx", pool, { lang: "vi", confusables: conf, rnd });
      expect(d.map((x) => x.word)).not.toContain("能力");
    }
  });

  it("dạng cách đọc / chọn Kanji: không lấy từ chỉ có kana", () => {
    for (const t of ["read", "kanji"] as QType[]) {
      for (let i = 0; i < 30; i++) {
        const d = pickDistractors(target, t, pool, { lang: "vi", confusables: conf, rnd });
        expect(d.some(isKana)).toBe(false);
      }
    }
  });

  it("chọn Kanji / nghe chọn từ: không lấy từ đồng âm", () => {
    for (const t of ["kanji", "listenWord"] as QType[]) {
      const d = pickDistractors(target, t, pool, { lang: "vi", confusables: conf, rnd, n: 5 });
      expect(d.map((x) => x.reading)).not.toContain("さいのう");
    }
  });

  it("ưu tiên từ cùng group", () => {
    const d = pickDistractors(target, "mean", pool, { lang: "vi", confusables: conf, rnd, n: 1 });
    expect(d[0].group).toBe("g");
  });

  it("dữ liệu thật: trong từng bài, mọi từ đều có đủ 3 đáp án nhiễu hợp lệ cho mọi dạng", () => {
    for (const x of ALL_WORDS) {
      const pool = ALL_WORDS.filter((y) => y.lesson === x.lesson);
      for (const t of ["mean", "read", "kanji", "ctx", "listenWord", "listenMean"] as QType[]) {
        if ((t === "read" || t === "kanji") && isKana(x)) continue;
        for (const lang of ["vi", "en", "zh"] as const) {
          const d = pickDistractors(x, t, pool, { lang, confusables: CONFUSABLES, rnd });
          expect(d, `${x.word} ${t} ${lang}`).toHaveLength(3);
        }
      }
    }
  }, 30_000);
});

describe("requeue", () => {
  it("chèn câu sai sau 3 câu", () => {
    expect(requeue(["a", "b", "c", "d", "e", "f"], 0, "A")).toEqual(["a", "b", "c", "d", "A", "e", "f"]);
  });
  it("gần cuối thì chèn vào cuối", () => {
    expect(requeue(["a", "b", "c"], 2, "C")).toEqual(["a", "b", "c", "C"]);
  });
  it("không sửa mảng gốc", () => {
    const q = ["a", "b"];
    requeue(q, 0, "x");
    expect(q).toEqual(["a", "b"]);
  });
});

describe("pickType", () => {
  it("không hỏi cách đọc / Kanji với từ chỉ có kana trong chế độ trộn", () => {
    const k = w("k", "しわ", "しわ", "nếp nhăn");
    for (let i = 0; i < 50; i++) expect(["read", "kanji"]).not.toContain(pickType(k, "mix", true, rnd));
  });
  it("không có giọng đọc thì không ra dạng nghe", () => {
    const k = w("k", "才能", "さいのう", "x");
    for (let i = 0; i < 50; i++) expect(pickType(k, "mix", false, rnd).startsWith("listen")).toBe(false);
  });
});

describe("Leitner", () => {
  const today = "2026-12-16";
  it("từ mới trả lời đúng vào hộp 1, hạn sau 1 ngày", () => {
    expect(review(undefined, true, today)).toEqual({ box: 1, due: addDays(today, INTERVALS[0]) });
  });
  it("đúng khi đến hạn thì lên hộp, khoảng cách 1-2-4-7-15", () => {
    let c = review(undefined, true, today);
    const boxes = [c.box];
    for (let i = 0; i < 6; i++) {
      c = review(c, true, c.due);
      boxes.push(c.box);
    }
    expect(boxes).toEqual([1, 2, 3, 4, 5, 5, 5]);
    expect(review({ box: 4, due: today }, true, today).due).toBe(addDays(today, 15));
  });
  it("đúng nhưng chưa đến hạn thì giữ nguyên", () => {
    const c = { box: 3, due: "2026-12-20" };
    expect(review(c, true, today)).toBe(c);
  });
  it("sai thì về hộp 1", () => {
    expect(review({ box: 5, due: "2027-01-01" }, false, today)).toEqual({ box: 1, due: "2026-12-17" });
  });
  it("dueIds lấy các từ đến hạn", () => {
    expect(dueIds({ a: { box: 1, due: today }, b: { box: 2, due: "2026-12-17" }, c: { box: 1, due: "2026-12-01" } }, today).sort()).toEqual(["a", "c"]);
  });
});

describe("storage", () => {
  const mem = (o: Record<string, string>) => ({ getItem: (k: string) => o[k] ?? null, setItem: (k: string, v: string) => void (o[k] = v) });

  it("chuyển dữ liệu bản mẫu HTML (v1) sang v2", () => {
    const p = loadProgress(mem({ "vocab-weak": '{"0":2,"5":0}', "vocab-known": '{"3":1}', "vocab-done": '{"1":true}' }));
    expect(p.version).toBe(CURRENT_VERSION);
    expect(p.weak).toEqual({ w0011: 2 });
    expect(p.known).toEqual({ w0014: 1 });
    expect(p.done).toEqual({ "1": true });
    expect(p.settings.lang).toBe("vi");
  });
  it("dữ liệu v2 thiếu trường thì được vá mặc định", () => {
    const p = migrate({ version: 2, weak: { w0011: 1 }, settings: { lang: "en" } });
    expect(p.weak).toEqual({ w0011: 1 });
    expect(p.boxes).toEqual({});
    expect(p.settings).toMatchObject({ lang: "en", effect: "sakura" });
  });
  it("JSON hỏng thì bắt đầu lại, không crash", () => {
    expect(loadProgress(mem({ [STORAGE_KEY]: "{oops" })).weak).toEqual({});
  });
  it("phiên bản tương lai không biết thì bắt đầu lại", () => {
    expect(migrate({ version: 99, weak: { x: 1 } }).weak).toEqual({});
  });
});
