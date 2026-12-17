#!/usr/bin/env node
/**
 * npm run import-words -- <file.csv> [--final]
 *
 * File gồm các cột: số thứ tự, từ, cách đọc (có thể thêm cột loại từ / nhóm).
 * Ngăn cách bằng dấu phẩy, tab hoặc chấm phẩy; dòng tiêu đề (nếu có) được bỏ qua.
 *
 * Script làm bước 1–2:
 *   1. Bỏ từ đã có (so theo word + reading) và báo lại các từ trùng.
 *   2. Chia thành bài 80–100 từ, ghi file nháp vào thư mục data-import/.
 * Phần dư chưa đủ 80 từ được lưu vào data-import/pending.csv và tự gộp ở lần chạy sau
 * (thêm --final để biến phần dư thành một bài ngắn).
 * Sau đó Claude Code điền Hán Việt, nhóm nghĩa, nghĩa VI/EN/中, câu ví dụ tự viết,
 * rồi chuyển file vào src/data/vocab/ và chạy npm run check-data.
 */
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { splitLessons } from "./lib/split.mjs";

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const vocabDir = path.join(root, "src/data/vocab");
const outDir = path.join(root, "data-import");
const pendingFile = path.join(outDir, "pending.csv");

const args = process.argv.slice(2);
const final = args.includes("--final");
const file = args.find((a) => !a.startsWith("--"));
if (!file) {
  console.error("Cách dùng: npm run import-words -- <file.csv> [--final]");
  process.exit(1);
}

/** Đọc CSV đơn giản: hỗ trợ dấu ngoặc kép, phân cách , \t ; */
export function parseCsv(text) {
  const lines = text.replace(/^﻿/, "").split(/\r?\n/).filter((l) => l.trim());
  if (!lines.length) return [];
  const sep = ["\t", ";", ","].find((s) => lines[0].includes(s)) ?? ",";
  const parseLine = (l) => {
    const out = [];
    let cur = "", q = false;
    for (let i = 0; i < l.length; i++) {
      const c = l[i];
      if (q) {
        if (c === '"' && l[i + 1] === '"') { cur += '"'; i++; }
        else if (c === '"') q = false;
        else cur += c;
      } else if (c === '"') q = true;
      else if (c === sep) { out.push(cur.trim()); cur = ""; }
      else cur += c;
    }
    out.push(cur.trim());
    return out;
  };
  const rows = lines.map(parseLine);
  if (rows.length && !/^\d+$/.test(rows[0][0])) rows.shift(); // dòng tiêu đề
  return rows
    .filter((r) => r.length >= 3 && /^\d+$/.test(r[0]) && r[1])
    .map((r) => ({ no: Number(r[0]), word: r[1], reading: r[2] || r[1], pos: r[3] || "", group: r[4] || "" }));
}

const existing = fs.readdirSync(vocabDir).filter((f) => f.endsWith(".json")).flatMap((f) => JSON.parse(fs.readFileSync(path.join(vocabDir, f), "utf8")));
const lessons = JSON.parse(fs.readFileSync(path.join(root, "src/data/lessons.json"), "utf8"));
const key = (w) => `${w.word}｜${w.reading}`;
const have = new Map(existing.map((w) => [key(w), w]));

let rows = parseCsv(fs.readFileSync(path.resolve(file), "utf8"));
if (fs.existsSync(pendingFile)) {
  const pend = parseCsv(fs.readFileSync(pendingFile, "utf8"));
  if (pend.length) console.log(`↺ Gộp ${pend.length} từ còn dư từ lần trước (data-import/pending.csv).`);
  rows = [...pend, ...rows];
}
rows.sort((a, b) => a.no - b.no);

const dupExisting = [], dupFile = [], fresh = [], seen = new Set();
for (const r of rows) {
  const k = key(r);
  if (have.has(k)) dupExisting.push({ ...r, old: have.get(k) });
  else if (seen.has(k)) dupFile.push(r);
  else {
    seen.add(k);
    fresh.push(r);
  }
}
const usedNo = new Set(existing.map((w) => w.no));
const noClash = fresh.filter((r) => usedNo.has(r.no));

console.log(`\nĐọc ${rows.length} dòng → ${fresh.length} từ mới.`);
if (dupExisting.length) {
  console.log(`\n⚠️  ${dupExisting.length} từ đã có trong app (bỏ qua):`);
  for (const d of dupExisting) console.log(`   #${d.no} ${d.word}（${d.reading}） — đã có ở bài ${d.old.lesson}, số ${d.old.no}`);
}
if (dupFile.length) {
  console.log(`\n⚠️  ${dupFile.length} từ bị lặp trong chính file (bỏ qua):`);
  for (const d of dupFile) console.log(`   #${d.no} ${d.word}（${d.reading}）`);
}
if (noClash.length) {
  console.log(`\n⚠️  ${noClash.length} từ trùng số thứ tự với từ đã có (cần kiểm tra lại số):`);
  for (const d of noClash) console.log(`   #${d.no} ${d.word}`);
}

const boundary = (i) => {
  const a = fresh[i - 1], b = fresh[i];
  if (!a || !b) return false;
  return (a.group && b.group && a.group !== b.group) || (a.pos && b.pos && a.pos !== b.pos) || b.no - a.no > 1;
};
const { lessons: parts, pending } = splitLessons(fresh, { boundary, final });

fs.mkdirSync(outDir, { recursive: true });
let nextId = Math.max(0, ...lessons.filter((l) => l.kind === "vocab").map((l) => l.id)) + 1;
const newLessons = [];
for (const part of parts) {
  const id = nextId++;
  const pad = String(id).padStart(2, "0");
  const words = part.map((r) => ({
    id: `w${String(r.no).padStart(4, "0")}`,
    lesson: id,
    no: r.no,
    word: r.word,
    reading: r.reading,
    hanViet: null,
    pos: r.pos || "",
    group: r.group || "",
    meaning: { vi: "", en: "", zh: "" },
    example: { ja: "", blank: "", vi: "", en: "", zh: "" },
  }));
  fs.writeFileSync(path.join(outDir, `lesson-${pad}.json`), JSON.stringify(words, null, 1) + "\n");
  newLessons.push({ id, title: `Bài ${id} (đặt tên theo chủ đề)`, range: [part[0].no, part[part.length - 1].no], defaultDone: false, kind: "vocab" });
  console.log(`\n✓ Bài ${id}: ${part.length} từ, số ${part[0].no}–${part[part.length - 1].no} → data-import/lesson-${pad}.json`);
}
if (newLessons.length) fs.writeFileSync(path.join(outDir, "lessons-new.json"), JSON.stringify(newLessons, null, 1) + "\n");

if (pending.length) {
  fs.writeFileSync(pendingFile, "no,word,reading,pos,group\n" + pending.map((r) => [r.no, r.word, r.reading, r.pos, r.group].join(",")).join("\n") + "\n");
  console.log(`\n… ${pending.length} từ chưa đủ 80 để thành bài, đã lưu vào data-import/pending.csv và sẽ được gộp ở lần sau (hoặc chạy lại với --final).`);
} else if (fs.existsSync(pendingFile)) fs.rmSync(pendingFile);

if (newLessons.length) {
  console.log(`
Bước tiếp theo (Claude Code làm):
  3. Điền hanViet, pos, group, meaning vi/en/zh và câu ví dụ TỰ VIẾT (không chép sách) cho từng từ;
     đặt tên bài theo chủ đề; chỉnh chỗ cắt bài nếu cần (giữ 80–100 từ).
  4. Chuyển data-import/lesson-XX.json vào src/data/vocab/, thêm lessons-new.json vào src/data/lessons.json,
     cập nhật confusables.json, chạy npm run check-data rồi commit.`);
}
