import { ALL_WORDS, CONFUSABLES } from ".";
import type { Word } from "../lib/types";
import synJson from "./synonyms.json";

/** Một phần trong chuyên đề: tiêu đề + danh sách từ (theo mặt chữ, tra ra từ có trong app). */
/** Một nhóm đồng nghĩa: từ đầu là từ gốc, các từ sau là từ thay thế được (言い換え). */
export type SynTerm = { w: string; r?: string };
export type SynItem = { no: number; words: SynTerm[]; vi: string; note?: string };
export type TopicSection = { title: string; note?: string; words: Word[]; pairs?: [Word, Word][]; syn?: SynItem[] };
export type Topic = { slug: string; icon: string; title: string; desc: string; sections: TopicSection[] };

const BY_WORD = new Map(ALL_WORDS.map((w) => [w.word, w]));
/** Các mặt chữ không tìm thấy (để test bắt lỗi khi dữ liệu thay đổi). */
export const MISSING: string[] = [];
const pick = (list: string) =>
  list.split(/\s+/).filter(Boolean).flatMap((s) => {
    const w = BY_WORD.get(s);
    if (!w) MISSING.push(s);
    return w ? [w] : [];
  });

// Thứ tự giữ đúng như bảng "Từ vựng Katakana N2".
// Cách viết trong app: ウイークデー → ウィークデー, キャリヤ → キャリア, デモンストレーション → デモ.
const KATAKANA = pick(`
アンテナ イヤホン サイレン コード モニター メーター ペア リズム アクセント アルファベット
アドレス メモ マーク イラスト サイン スター アンコール モデル サンプル スタイル
ウエスト カロリー オーバー コントロール カーブ コース レース リード トップ ゴール
パス ベスト レギュラー コーチ キャプテン サークル キャンパス オリエンテーション カリキュラム レッスン
プログラム レクリエーション レジャー ガイド シーズン ダイヤ ウィークデー サービス アルコール インテリア
コーナー カウンター スペース オープン センター カルチャー ブーム インフォメーション キャッチ メディア
コメント コラム エピソード アリバイ シリーズ ポイント キー マスター ビジネス キャリア
ベテラン フリー エコノミー キャッシュ インフレ デモ メーカー システム ケース パターン`);
const KATAKANA_IDS = new Set(KATAKANA.map((w) => w.id));
const KATAKANA_MORE = ALL_WORDS.filter((w) => /^[ァ-ヺー・]+$/.test(w.word) && !KATAKANA_IDS.has(w.id));

const ONO_FEEL = pick("にこにこ にやにや どきどき はらはら かんかん ぼんやり いきいき");
const ONO_MOVE = pick("うろうろ のろのろ ふらふら ぶらぶら こっそり ばったり さっさと さっと せっせと どっと すっと ちゃんと");
const ONO_STATE = pick("びしょびしょ ぎっしり たっぷり さっぱり すっきり あっさり ずらりと しいんと ざっと");
const REPEAT = pick("しばしば たびたび わざわざ いよいよ いちいち たまたま 騒々しい 少々 徐々に 続々と 所々 元々 一人一人");

const PAIRS: [Word, Word][] = CONFUSABLES.flatMap(([a, b]) => {
  const x = BY_WORD.get(a), y = BY_WORD.get(b);
  return x && y ? [[x, y] as [Word, Word]] : [];
});
const SYN = synJson as { title: string; parts: { title: string; items: SynItem[] }[] };
/** Tra từ trong app theo mặt chữ (bỏ な/に/する ở cuối nếu cần) để mở trang chi tiết. */
export const appWordOf = (t: SynTerm): Word | undefined =>
  BY_WORD.get(t.w) ?? BY_WORD.get(t.w.replace(/(な|に|する|で)$/, ""));
export const SYN_ITEMS = SYN.parts.flatMap((p) => p.items);
const uniq = (ws: Word[]) => [...new Map(ws.map((w) => [w.id, w])).values()];

export const TOPICS: Topic[] = [
  {
    slug: "katakana",
    icon: "🅰️",
    title: "Từ Katakana",
    desc: "Từ mượn viết bằng Katakana hay ra trong đề N2: thể thao, trường học, truyền thông, kinh doanh…",
    sections: [
      { title: "Katakana N2 trọng tâm", note: "80 từ, giữ đúng thứ tự bảng tổng hợp.", words: KATAKANA },
      { title: "Katakana khác trong Umi", words: KATAKANA_MORE },
    ],
  },
  {
    slug: "tu-lay",
    icon: "🔁",
    title: "Từ láy & từ tượng thanh",
    desc: "オノマトペ (tượng thanh, tượng hình) và các từ lặp âm như しばしば, 徐々に…",
    sections: [
      { title: "Cảm xúc, vẻ mặt", words: ONO_FEEL },
      { title: "Cử động, cách làm", words: ONO_MOVE },
      { title: "Trạng thái, mức độ", words: ONO_STATE },
      { title: "Từ lặp (しばしば, 〜々)", words: REPEAT },
    ],
  },
  {
    slug: "de-nham",
    icon: "⚖️",
    title: "Từ gần nghĩa, dễ nhầm",
    desc: "Các cặp từ nghĩa gần nhau, hay bị dùng nhầm trong câu. Xem kỹ ví dụ để phân biệt.",
    sections: [{ title: "Các cặp dễ nhầm", words: uniq(PAIRS.flat()), pairs: PAIRS }],
  },
  {
    slug: "dong-nghia",
    icon: "🔄",
    title: "Từ đồng nghĩa (言い換え)",
    desc: "Các cặp từ đồng nghĩa N2 đã từng ra JLPT, dạng bài chọn từ gần nghĩa nhất.",
    sections: SYN.parts.map((p) => ({
      title: p.title,
      syn: p.items,
      words: uniq(p.items.flatMap((i) => i.words.flatMap((t) => appWordOf(t) ?? []))),
    })),
  },
];

export const topicWords = (t: Topic) => uniq(t.sections.flatMap((s) => s.words));
