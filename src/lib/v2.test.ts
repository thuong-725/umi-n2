import { describe, expect, it } from "vitest";
// @ts-expect-error: module .mjs không có khai báo kiểu
import { planSizes, splitLessons } from "../../scripts/lib/split.mjs";
import { mergeProgress } from "./merge";
import { applyAnswer, streak } from "./progressStore";
import { emptyProgress, migrate, type Progress } from "./storage";
import { buildExam, gradeExam } from "./exam";
import { toRomaji, norm } from "./romaji";
import { rowsToProgress } from "./sync";
import { ALL_GRAMMAR, ALL_WORDS, CONFUSABLES } from "../data";
import { fillOptions } from "../screens/GrammarQuiz";

const range = (n: number) => Array.from({ length: n }, (_, i) => i);

describe("chia bài 80–100 từ", () => {
  it("mọi bài đều 80–100 từ, giữ đúng thứ tự, phần dư < 80", () => {
    for (let n = 0; n <= 1200; n++) {
      const { lessons, pending } = splitLessons(range(n));
      for (const l of lessons) {
        expect(l.length).toBeGreaterThanOrEqual(80);
        expect(l.length).toBeLessThanOrEqual(100);
      }
      expect([...lessons.flat(), ...pending]).toEqual(range(n));
      expect(pending.length).toBeLessThan(80);
    }
  });
  it("chia đều khi được: 185 → 93 + 92, 250 → 84 + 83 + 83", () => {
    expect(planSizes(185).sizes).toEqual([93, 92]);
    expect(planSizes(250).sizes).toEqual([84, 83, 83]);
    expect(planSizes(100).sizes).toEqual([100]);
  });
  it("101–159 từ: một bài 100 từ, phần dư chờ lần sau", () => {
    expect(planSizes(101)).toEqual({ sizes: [100], pending: 1 });
    expect(planSizes(159)).toEqual({ sizes: [100], pending: 59 });
  });
  it("dưới 80 từ thì chưa tạo bài; --final thì tạo bài ngắn", () => {
    expect(splitLessons(range(50)).lessons).toEqual([]);
    expect(splitLessons(range(50), { final: true }).lessons).toEqual([range(50)]);
  });
});

describe("chia bài: chỗ cắt ưu tiên không phá quy tắc", () => {
  it("bỏ qua chỗ cắt làm bài sau vượt 100", () => {
    const { lessons } = splitLessons(range(190), { boundary: (i: number) => i === 89 });
    for (const l of lessons) expect(l.length).toBeLessThanOrEqual(100);
    expect(lessons.map((l: number[]) => l.length)).toEqual([95, 95]);
  });
  it("dời chỗ cắt tới ranh giới gần nhất", () => {
    const { lessons } = splitLessons(range(190), { boundary: (i: number) => i === 92 });
    expect(lessons.map((l: number[]) => l.length)).toEqual([92, 98]);
  });
});

const T = "2026-12-17";
const NOW = "2026-12-17T10:00:00.000Z";

describe("gộp tiến độ khách khi đăng nhập lần đầu", () => {
  const acc: Progress = {
    ...emptyProgress(),
    boxes: { a: { box: 2, due: "2026-12-19" }, b: { box: 4, due: "2026-12-30" } },
    stats: { a: { c: 3, w: 1, last: "2026-12-10T00:00:00Z" } },
    known: { a: 1 },
    done: { "1": true },
    days: { [T]: 5 },
    settings: { ...emptyProgress().settings, lang: "en" },
  };
  const guest: Progress = {
    ...emptyProgress(),
    boxes: { a: { box: 3, due: "2026-12-21" }, b: { box: 1, due: "2026-12-18" }, c: { box: 1, due: "2026-12-18" } },
    stats: { a: { c: 2, w: 2, last: "2026-12-15T00:00:00Z" }, c: { c: 0, w: 1, last: NOW } },
    known: { c: 1 },
    weak: { c: 1 },
    done: { "2": true },
    days: { [T]: 3, "2026-12-16": 4 },
    sessions: [{ id: "s1", mode: "mean", title: "x", lessonIds: [1], total: 5, correct: 4, startedAt: NOW, finishedAt: NOW, wrongIds: [] }],
  };
  const m = mergeProgress(acc, guest);
  it("lấy hộp Leitner cao hơn", () => {
    expect(m.boxes.a.box).toBe(3);
    expect(m.boxes.b.box).toBe(4);
    expect(m.boxes.c.box).toBe(1);
  });
  it("cộng dồn số lần đúng/sai, giữ lần gần nhất", () => {
    expect(m.stats.a).toEqual({ c: 5, w: 3, last: "2026-12-15T00:00:00Z" });
    expect(m.stats.c.w).toBe(1);
  });
  it("hợp đã thuộc / bài đã xong, cộng nhật ký ngày, nối lịch sử, giữ cài đặt tài khoản", () => {
    expect(Object.keys(m.known).sort()).toEqual(["a", "c"]);
    expect(m.done).toEqual({ "1": true, "2": true });
    expect(m.days).toEqual({ [T]: 8, "2026-12-16": 4 });
    expect(m.sessions.map((s) => s.id)).toEqual(["s1"]);
    expect(m.settings.lang).toBe("en");
    expect(m.weak.c).toBe(1);
  });
  it("gộp hai lần không nhân đôi lịch sử luyện tập", () => {
    expect(mergeProgress(m, guest).sessions.length).toBe(1);
  });
});

describe("ghi nhận câu trả lời", () => {
  it("đếm đúng/sai, mỗi từ chỉ tính một lần mỗi ngày", () => {
    let p = emptyProgress();
    p = applyAnswer(p, "w1", true, T, NOW);
    p = applyAnswer(p, "w1", false, T, NOW);
    p = applyAnswer(p, "w2", true, T, NOW);
    expect(p.stats.w1).toEqual({ c: 1, w: 1, last: NOW });
    expect(p.days[T]).toBe(2);
    expect(p.weak.w1).toBe(1);
    expect(p.boxes.w1.box).toBe(1);
    expect(streak(p, T)).toBe(1);
  });
  it("ngữ pháp không vào lịch Leitner", () => {
    const p = applyAnswer(emptyProgress(), "g001", true, T, NOW, false);
    expect(p.boxes).toEqual({});
    expect(p.stats.g001.c).toBe(1);
  });
  it("migration v2 → v3: nhật ký ngày thành số đếm", () => {
    const p = migrate({ version: 2, days: { [T]: ["a", "b", "c"] }, boxes: { a: { box: 2, due: T } } });
    expect(p.version).toBe(3);
    expect(p.days[T]).toBe(3);
    expect(p.sessions).toEqual([]);
    expect(p.boxes.a.box).toBe(2);
  });
});

describe("đồng bộ Supabase: dòng dữ liệu → tiến độ", () => {
  it("đọc đúng các cột", () => {
    const p = rowsToProgress({
      words: [{ word_id: "w0011", known: true, leitner_box: 3, due_date: "2026-12-20", correct_count: 4, wrong_count: 1, weak_score: 1, last_seen: NOW }],
      lessons: [{ lesson_id: 2, done: true, done_at: NOW }],
      days: [{ day: T, reviewed_count: 7 }],
      sessions: [],
      settings: { meaning_lang: "zh", tts_rate: 0.7, auto_speak: true, theme: "dark", effect: "snow" },
    });
    expect(p.known.w0011).toBe(1);
    expect(p.boxes.w0011).toEqual({ box: 3, due: "2026-12-20" });
    expect(p.stats.w0011).toEqual({ c: 4, w: 1, last: NOW });
    expect(p.done["2"]).toBe(true);
    expect(p.days[T]).toBe(7);
    expect(p.settings).toMatchObject({ lang: "zh", rate: 0.7, autoRead: true, theme: "dark", effect: "snow" });
  });
});

describe("thi thử", () => {
  const exam = buildExam({
    words: ALL_WORDS.slice(0, 60),
    grammar: ALL_GRAMMAR.slice(0, 20),
    wordPool: ALL_WORDS,
    grammarOptions: (g) => fillOptions(g, ALL_GRAMMAR),
    lang: "vi",
    confusables: CONFUSABLES,
    canListen: false,
  });
  it("30 câu, 2/3 từ vựng 1/3 ngữ pháp, không trùng mục, mỗi câu 4 đáp án khác nhau", () => {
    expect(exam.length).toBe(30);
    expect(exam.filter((q) => q.type === "gfill" || q.type === "gstar").length).toBe(10);
    expect(new Set(exam.map((q) => q.itemId)).size).toBe(30);
    for (const q of exam) {
      expect(q.options.length).toBe(4);
      expect(new Set(q.options.map((o) => o.label)).size).toBe(4);
      expect(q.answer).toBeGreaterThanOrEqual(0);
      expect(q.type.startsWith("listen")).toBe(false);
    }
  });
  it("chấm điểm theo dạng, câu bỏ trống tính sai", () => {
    const ans = exam.map((q, i) => (i < 20 ? q.answer : null));
    const r = gradeExam(exam, ans);
    expect(r.correct).toBe(20);
    expect(r.wrong.length).toBe(10);
    expect(Object.values(r.byType).reduce((s, b) => s + b.t, 0)).toBe(30);
  });
  it("câu ★: đáp án là mảnh nằm ở vị trí ★", () => {
    for (const q of exam.filter((x) => x.type === "gstar")) expect(q.options[q.answer].label).toBe(q.star!.pieces[q.star!.star]);
  });
});

describe("tìm kiếm", () => {
  it("kana → romaji (Hepburn)", () => {
    expect(toRomaji("きゅうりょう")).toBe("kyuuryou");
    expect(toRomaji("しゅっせ")).toBe("shusse");
    expect(toRomaji("ちょきん")).toBe("chokin");
    expect(toRomaji("まっちゃ")).toBe("matcha");
    expect(toRomaji("コーヒー")).toBe("koohii");
  });
  it("bỏ dấu tiếng Việt", () => {
    expect(norm("Tiền Lương")).toBe("tien luong");
    expect(norm("Đi bộ")).toBe("di bo");
  });
});

describe("tìm Kanji", async () => {
  const { matchKanji } = await import("../pages/KanjiPage");
  const { default: data } = await import("../data/kanji.json");
  const K = data as import("../data/kanji").Kanji[];
  const get = (c: string) => K.find((k) => k.char === c)!;
  it("tìm theo chữ, Hán Việt không dấu, âm đọc và romaji", () => {
    const k = get("調");
    expect(matchKanji(k, "調")).toBe(true);
    expect(matchKanji(k, "dieu")).toBe(true);
    expect(matchKanji(k, "ちょう")).toBe(true);
    expect(matchKanji(k, "chou")).toBe(true);
    expect(matchKanji(k, "しら")).toBe(true);
  });
  it("không khớp chữ không liên quan", () => {
    expect(matchKanji(get("井"), "dieu")).toBe(false);
    expect(matchKanji(get("井"), "調")).toBe(false);
  });
  it("dữ liệu: 455 chữ, không trùng, từ ghép chứa đúng chữ đó", () => {
    expect(K).toHaveLength(455);
    expect(new Set(K.map((k) => k.char)).size).toBe(455);
    for (const k of K) for (const w of k.words) expect(w.w).toContain(k.char);
  });
});

describe("chuyên đề", async () => {
  const { MISSING, TOPICS } = await import("../data/topics");
  it("mọi từ trong chuyên đề đều có trong dữ liệu", () => {
    expect(MISSING).toEqual([]);
  });
  it("bộ Katakana trọng tâm có đủ 80 từ, không trùng", () => {
    const ws = TOPICS.find((t) => t.slug === "katakana")!.sections[0].words;
    expect(ws).toHaveLength(80);
    expect(new Set(ws.map((w) => w.id)).size).toBe(80);
  });
});

describe("link YouTube", async () => {
  const { parseYouTube, ytKey } = await import("./youtube");
  const id = "abcDEF12345";
  it("đọc được các dạng link video", () => {
    for (const u of [
      `https://www.youtube.com/watch?v=${id}`,
      `https://youtube.com/watch?v=${id}&t=30s`,
      `https://m.youtube.com/watch?v=${id}`,
      `https://youtu.be/${id}?si=xyz`,
      `https://www.youtube.com/shorts/${id}`,
      `https://www.youtube.com/live/${id}`,
      `https://www.youtube.com/embed/${id}`,
      `youtube.com/watch?v=${id}`,
      id,
    ]) expect(parseYouTube(u), u).toEqual({ kind: "video", id });
  });
  it("đọc playlist và video trong playlist", () => {
    const list = "PLabcdefghijklmnop";
    expect(parseYouTube(`https://www.youtube.com/playlist?list=${list}`)).toEqual({ kind: "playlist", list });
    expect(parseYouTube(`https://music.youtube.com/playlist?list=${list}`)).toEqual({ kind: "playlist", list });
    expect(parseYouTube(`https://www.youtube.com/watch?v=${id}&list=${list}`)).toEqual({ kind: "video", id, list });
  });
  it("từ chối link không phải YouTube", () => {
    for (const u of ["https://vimeo.com/123", "https://example.com/watch?v=abcDEF12345", "xin chào", "https://www.youtube.com/@kenh"]) expect(parseYouTube(u), u).toBeNull();
  });
  it("khoá trùng nhau cho cùng một video", () => {
    expect(ytKey(parseYouTube(`https://youtu.be/${id}`)!)).toBe(ytKey(parseYouTube(`https://www.youtube.com/watch?v=${id}&t=5`)!));
  });
});
