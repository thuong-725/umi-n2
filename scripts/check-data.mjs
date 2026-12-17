// Kiểm tra dữ liệu: npm run check-data
import { readdirSync, readFileSync } from "node:fs";
import { join, dirname } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..", "src", "data");
const read = (p) => JSON.parse(readFileSync(join(root, p), "utf8"));
const errors = [];
/** Bài 1 và 2 giữ nguyên như cũ (69 và 81 từ); từ bài 3 trở đi mỗi bài phải có 80–100 từ. */
const LEGACY_VOCAB_LESSONS = new Set([1, 2]);
const err = (m) => errors.push(m);
const BLANK = "＿＿";
const count = (s, sub) => s.split(sub).length - 1;
const empty = (v) => typeof v !== "string" || !v.trim();
const LANGS = ["vi", "en", "zh"];

const lessons = read("lessons.json");
const lessonIds = new Set();
for (const l of lessons) {
  if (lessonIds.has(l.id)) err(`Bài ${l.id}: trùng id bài`);
  lessonIds.add(l.id);
  if (!["vocab", "grammar"].includes(l.kind)) err(`Bài ${l.id}: kind không hợp lệ`);
}

// ---- từ vựng ----
const words = readdirSync(join(root, "vocab"))
  .filter((f) => f.endsWith(".json"))
  .flatMap((f) => read(join("vocab", f)).map((w) => ({ ...w, _file: f })));
const ids = new Map(), wr = new Map(), byWord = new Set(), nos = new Map();
for (const w of words) {
  const tag = `${w._file} ${w.id} ${w.word}`;
  if (ids.has(w.id)) err(`${tag}: trùng id với ${ids.get(w.id)}`);
  ids.set(w.id, w._file);
  const k = `${w.word}|${w.reading}`;
  if (wr.has(k)) err(`${tag}: trùng word+reading với ${wr.get(k)}`);
  wr.set(k, w.id);
  if (nos.has(w.no)) err(`${tag}: trùng số thứ tự ${w.no} với ${nos.get(w.no)}`);
  nos.set(w.no, w.id);
  byWord.add(w.word);
  for (const f of ["word", "reading", "group"]) if (empty(w[f])) err(`${tag}: thiếu ${f}`);
  const l = lessons.find((x) => x.id === w.lesson);
  if (!l) err(`${tag}: bài ${w.lesson} không có trong lessons.json`);
  else if (l.kind !== "vocab") err(`${tag}: bài ${w.lesson} không phải bài từ vựng`);
  else if (w.no < l.range[0] || w.no > l.range[1]) err(`${tag}: số ${w.no} nằm ngoài range của bài ${l.id}`);
  for (const g of LANGS) {
    if (empty(w.meaning?.[g])) err(`${tag}: meaning.${g} trống`);
    if (empty(w.example?.[g])) err(`${tag}: example.${g} trống`);
  }
  if (empty(w.example?.ja)) err(`${tag}: example.ja trống`);
  const b = w.example?.blank ?? "";
  if (count(b, BLANK) !== 1) err(`${tag}: câu blank phải chứa đúng một "${BLANK}" (đang có ${count(b, BLANK)})`);
}

// ---- cặp dễ nhầm ----
for (const pair of read("confusables.json")) {
  if (!Array.isArray(pair) || pair.length !== 2) { err(`confusables: cặp không hợp lệ ${JSON.stringify(pair)}`); continue; }
  for (const x of pair) if (!byWord.has(x)) err(`confusables: không có từ "${x}" (cặp ${pair.join("–")})`);
}

// ---- ngữ pháp ----
const gps = readdirSync(join(root, "grammar"))
  .filter((f) => f.endsWith(".json"))
  .flatMap((f) => read(join("grammar", f)).map((g) => ({ ...g, _file: f })));
const gids = new Set(gps.map((g) => g.id));
const seenG = new Set();
for (const g of gps) {
  const tag = `${g._file} ${g.id} ${g.pattern}`;
  if (seenG.has(g.id)) err(`${tag}: trùng id`);
  seenG.add(g.id);
  if (ids.has(g.id)) err(`${tag}: id trùng với id từ vựng`);
  const l = lessons.find((x) => x.id === g.lesson);
  if (!l || l.kind !== "grammar") err(`${tag}: bài ${g.lesson} không phải bài ngữ pháp`);
  for (const f of ["pattern", "connection"]) if (empty(g[f])) err(`${tag}: thiếu ${f}`);
  for (const x of LANGS) if (empty(g.meaning?.[x])) err(`${tag}: meaning.${x} trống`);
  for (const s of g.similar ?? []) if (!gids.has(s)) err(`${tag}: similar "${s}" không tồn tại`);
  if (!g.examples?.length) err(`${tag}: chưa có câu ví dụ`);
  (g.examples ?? []).forEach((e, i) => {
    for (const x of ["ja", ...LANGS]) if (empty(e[x])) err(`${tag}: examples[${i}].${x} trống`);
    if (count(e.blank ?? "", BLANK) !== 1) err(`${tag}: examples[${i}].blank phải chứa đúng một "${BLANK}"`);
  });
  (g.order ?? []).forEach((o, i) => {
    if (o.pieces?.length !== 4 || o.pieces.some(empty)) err(`${tag}: order[${i}] cần đúng 4 mảnh`);
    if (new Set(o.pieces).size !== 4) err(`${tag}: order[${i}] có mảnh trùng nhau`);
    if (![0, 1, 2, 3].includes(o.star)) err(`${tag}: order[${i}].star phải là 0–3`);
    for (const x of LANGS) if (empty(o[x])) err(`${tag}: order[${i}].${x} trống`);
  });
}

// quy tắc chia bài 80–100 từ
for (const l of lessons.filter((x) => x.kind === "vocab" && !LEGACY_VOCAB_LESSONS.has(x.id))) {
  const n = words.filter((w) => w.lesson === l.id).length;
  if (n && (n < 80 || n > 100)) err(`Bài ${l.id}: có ${n} từ, cần 80–100 từ mỗi bài`);
}
if (lessons.some((l) => l.kind === "vocab" && l.id > 100)) err("Id bài từ vựng phải nhỏ hơn 101 (101+ dành cho ngữ pháp)");

// Kanji
const kanji = read("kanji.json");
const seenK = new Set();
for (const k of kanji) {
  const tag = `Kanji ${k.char}`;
  if (typeof k.char !== "string" || [...k.char].length !== 1) err(`${tag}: char phải là đúng một chữ`);
  if (seenK.has(k.char)) err(`${tag}: trùng chữ`);
  seenK.add(k.char);
  if (!Number.isInteger(k.chapter) || !Number.isInteger(k.lesson)) err(`${tag}: thiếu chương / bài`);
  if (k.hanViet !== null && (empty(k.hanViet) || k.hanViet !== k.hanViet.toUpperCase())) err(`${tag}: hanViet phải viết HOA hoặc null`);
  if (!Array.isArray(k.on) || !Array.isArray(k.kun) || !(k.on.length + k.kun.length)) err(`${tag}: thiếu âm On / Kun`);
  for (const x of ["vi", "en"]) if (empty(k.meaning?.[x])) err(`${tag}: meaning.${x} trống`);
  if (!Array.isArray(k.words) || k.words.length < 2) err(`${tag}: cần ít nhất 2 từ ghép`);
  for (const w of k.words ?? []) {
    if (empty(w.w) || empty(w.r) || empty(w.vi)) err(`${tag}: từ ghép thiếu w / r / vi`);
    else if (!w.w.includes(k.char)) err(`${tag}: từ ghép "${w.w}" không chứa chữ ${k.char}`);
  }
}

if (errors.length) {
  console.error(`✗ ${errors.length} lỗi dữ liệu:\n` + errors.map((e) => "  - " + e).join("\n"));
  process.exit(1);
}
console.log(`✓ Dữ liệu hợp lệ: ${lessons.length} bài, ${words.length} từ, ${gps.length} mẫu ngữ pháp, ${kanji.length} chữ Kanji.`);
