/** Chuyển kana → romaji (Hepburn) để tìm kiếm, và chuẩn hoá chuỗi để so khớp không dấu. */
const BASE: Record<string, string> = {
  あ: "a", い: "i", う: "u", え: "e", お: "o", か: "ka", き: "ki", く: "ku", け: "ke", こ: "ko",
  さ: "sa", し: "shi", す: "su", せ: "se", そ: "so", た: "ta", ち: "chi", つ: "tsu", て: "te", と: "to",
  な: "na", に: "ni", ぬ: "nu", ね: "ne", の: "no", は: "ha", ひ: "hi", ふ: "fu", へ: "he", ほ: "ho",
  ま: "ma", み: "mi", む: "mu", め: "me", も: "mo", や: "ya", ゆ: "yu", よ: "yo",
  ら: "ra", り: "ri", る: "ru", れ: "re", ろ: "ro", わ: "wa", ゐ: "i", ゑ: "e", を: "o", ん: "n",
  が: "ga", ぎ: "gi", ぐ: "gu", げ: "ge", ご: "go", ざ: "za", じ: "ji", ず: "zu", ぜ: "ze", ぞ: "zo",
  だ: "da", ぢ: "ji", づ: "zu", で: "de", ど: "do", ば: "ba", び: "bi", ぶ: "bu", べ: "be", ぼ: "bo",
  ぱ: "pa", ぴ: "pi", ぷ: "pu", ぺ: "pe", ぽ: "po", ゔ: "vu",
  ぁ: "a", ぃ: "i", ぅ: "u", ぇ: "e", ぉ: "o", ゃ: "ya", ゅ: "yu", ょ: "yo", ゎ: "wa",
};
const YOON: Record<string, string> = { ゃ: "a", ゅ: "u", ょ: "o" };

const toHira = (s: string) => s.replace(/[ァ-ヶ]/g, (c) => String.fromCharCode(c.charCodeAt(0) - 0x60));

export function toRomaji(input: string): string {
  const s = toHira(input);
  let out = "";
  for (let i = 0; i < s.length; i++) {
    const c = s[i], n = s[i + 1];
    if (c === "っ") {
      const next = n && BASE[n] ? BASE[n] : "";
      out += next.startsWith("ch") ? "t" : next[0] ?? "";
      continue;
    }
    if (c === "ー") {
      out += out.slice(-1);
      continue;
    }
    if (n && YOON[n] && BASE[c] && /i$/.test(BASE[c]) && c !== "い") {
      const b = BASE[c];
      const stem = /^(shi|chi|ji)$/.test(b) ? b.slice(0, -1) : b.slice(0, -1) + "y";
      out += stem + YOON[n];
      i++;
      continue;
    }
    out += BASE[c] ?? c;
  }
  return out;
}

/** Thường hoá để tìm kiếm: chữ thường, bỏ dấu tiếng Việt, bỏ khoảng trắng thừa. */
export const norm = (s: string) =>
  s
    .toLowerCase()
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .replace(/đ/g, "d")
    .replace(/\s+/g, " ")
    .trim();
