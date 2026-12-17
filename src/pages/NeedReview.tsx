import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { LESSONS, WORD_BY_ID, lessonWords } from "../data";
import { useAuth } from "../lib/auth";
import { isDone, useProgress } from "../lib/progressStore";
import type { Word } from "../lib/types";
import { Check, EmptyState, PageHeader } from "../components/kit";
import { WordRow } from "../components/WordRow";
import { useDue } from "../components/TodayCard";
import { useTitle } from "../layout/Layout";
import type { QuizState } from "../nav";

function Group({ id, icon, title, desc, words, empty }: { id: string; icon: string; title: string; desc: string; words: Word[]; empty: string }) {
  const p = useProgress();
  const nav = useNavigate();
  const [sel, setSel] = useState<Set<string>>(new Set());
  const [all, setAll] = useState(false);
  const shown = all ? words : words.slice(0, 8);
  const pick = sel.size ? words.filter((w) => sel.has(w.id)) : words;
  const start = () => {
    const st: QuizState = { lessons: [], mode: "mix", ids: pick.map((w) => w.id), title, back: "/can-on" };
    nav("/lam-bai", { state: st });
  };
  const toggle = (wid: string, v: boolean) => {
    const n = new Set(sel);
    if (v) n.add(wid);
    else n.delete(wid);
    setSel(n);
  };
  return (
    <section className="glass card need" aria-labelledby={`h-${id}`}>
      <div className="need-h">
        <div>
          <h2 id={`h-${id}`}>{icon} {title} <span className="cnt">{words.length}</span></h2>
          <p className="mut sm">{desc}</p>
        </div>
        {words.length > 0 && (
          <button className="go need-go" onClick={start}>
            {sel.size ? `Ôn ${sel.size} từ đã chọn` : "Ôn nhóm này"}
          </button>
        )}
      </div>
      {words.length === 0 ? (
        <p className="need-empty">{empty}</p>
      ) : (
        <>
          <div className="need-tools">
            <button className="linkbtn" onClick={() => setSel(new Set(words.map((w) => w.id)))}>Chọn tất cả</button>
            {sel.size > 0 && <button className="linkbtn" onClick={() => setSel(new Set())}>Bỏ chọn ({sel.size})</button>}
          </div>
          <div className="wtable" role="list" aria-label={title}>
            {shown.map((w) => (
              <WordRow key={w.id} w={w} p={p} showNo={false} check={<Check checked={sel.has(w.id)} onChange={(v) => toggle(w.id, v)} label={`Chọn ${w.word}`} />} />
            ))}
          </div>
          {words.length > 8 && (
            <button className="linkbtn more" onClick={() => setAll((a) => !a)}>{all ? "Thu gọn" : `Xem tất cả ${words.length} từ`}</button>
          )}
        </>
      )}
    </section>
  );
}

export function NeedReviewPage() {
  useTitle("Từ cần ôn");
  const p = useProgress();
  const { user } = useAuth();
  const due = useDue().map((id) => WORD_BY_ID.get(id)!).filter(Boolean);
  const weak = Object.keys(p.weak).filter((id) => p.weak[id] > 0 && WORD_BY_ID.has(id)).map((id) => WORD_BY_ID.get(id)!).sort((a, b) => p.weak[b.id] - p.weak[a.id]);
  const unknown = LESSONS.filter((l) => l.kind === "vocab" && isDone(l, p)).flatMap(lessonWords).filter((w) => !p.known[w.id]);
  const none = !due.length && !weak.length && !unknown.length;
  return (
    <div className="wrap screen">
      <PageHeader title="Từ cần ôn" sub="Tích chọn vài từ để ôn riêng, hoặc ôn cả nhóm." />
      {!user && <p className="notice">Bạn đang học ở chế độ khách: danh sách này lấy từ tiến độ lưu trên máy. <Link to="/dang-nhap" state={{ from: "/can-on" }}>Đăng nhập</Link> để đồng bộ trên mọi thiết bị.</p>}
      {none ? (
        <EmptyState icon="🎉" title="Chưa có từ nào cần ôn">Học thêm bài mới hoặc làm bài luyện tập, Umi sẽ nhắc bạn ôn đúng lúc.</EmptyState>
      ) : (
        <div className="need-list">
          <Group id="due" icon="📅" title="Đến hạn hôm nay" desc="Theo lịch ôn ngắt quãng (Leitner)." words={due} empty="Hôm nay không có từ nào đến hạn 🎉" />
          <Group id="weak" icon="⚠️" title="Hay sai" desc="Từ bạn trả lời sai nhiều hơn đúng gần đây." words={weak} empty="Không có từ nào hay sai. Giỏi lắm!" />
          <Group id="unk" icon="🌱" title="Chưa thuộc" desc="Từ trong các bài đã xong mà bạn chưa đánh dấu thuộc." words={unknown} empty="Bạn đã thuộc hết từ trong các bài đã xong." />
        </div>
      )}
    </div>
  );
}
