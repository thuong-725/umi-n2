import { describe, expect, it } from "vitest";
import { last7, streak } from "./progressStore";
import { emptyProgress } from "./storage";
import { ALL_GRAMMAR, GRAMMAR_BY_ID } from "../data";

const withDays = (days: Record<string, string[]>) => ({
  ...emptyProgress(),
  days: Object.fromEntries(Object.entries(days).map(([k, v]) => [k, v.length])),
});

describe("streak / last7", () => {
  it("đếm ngày liên tiếp tính cả hôm nay", () => {
    expect(streak(withDays({ "2026-12-14": ["a"], "2026-12-15": ["a"], "2026-12-16": ["b"] }), "2026-12-16")).toBe(3);
  });
  it("hôm nay chưa học thì vẫn giữ chuỗi tới hôm qua", () => {
    expect(streak(withDays({ "2026-12-14": ["a"], "2026-12-15": ["a"] }), "2026-12-16")).toBe(2);
  });
  it("đứt quãng thì chuỗi về 0", () => {
    expect(streak(withDays({ "2026-12-13": ["a"] }), "2026-12-16")).toBe(0);
  });
  it("last7 trả 7 ngày, ngày cuối là hôm nay, qua ranh giới tháng", () => {
    const r = last7(withDays({ "2026-11-30": ["a", "b"], "2026-12-03": ["c"] }), "2026-12-03");
    expect(r.map((d) => d.day)).toEqual(["2026-11-27", "2026-11-28", "2026-11-29", "2026-11-30", "2026-12-01", "2026-12-02", "2026-12-03"]);
    expect(r.map((d) => d.count)).toEqual([0, 0, 0, 2, 0, 0, 1]);
  });
});

describe("dữ liệu ngữ pháp", () => {
  it("đủ 110 mẫu, mỗi mẫu có câu ★ ghép lại đúng câu", () => {
    expect(ALL_GRAMMAR.length).toBe(110);
    for (const g of ALL_GRAMMAR) {
      expect(g.order?.length, g.id).toBeGreaterThan(0);
      for (const o of g.order!) expect(new Set(o.pieces).size, g.id).toBe(4);
    }
  });
  it("similar không trỏ về chính nó", () => {
    for (const g of ALL_GRAMMAR) for (const s of g.similar ?? []) {
      expect(s).not.toBe(g.id);
      expect(GRAMMAR_BY_ID.has(s)).toBe(true);
    }
  });
});
