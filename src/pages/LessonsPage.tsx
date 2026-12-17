import { LESSONS, lessonItemIds } from "../data";
import { isDone, setDone, useProgress } from "../lib/store";
import type { Lesson } from "../lib/types";
import { toast } from "../components/ui";
import { PageHeader } from "../components/kit";
import { useTitle } from "../layout/Layout";
import { useGo, type Go } from "../nav";

function LessonCard({ l, go }: { l: Lesson; go: Go }) {
  const p = useProgress();
  const ids = lessonItemIds(l);
  const known = ids.filter((id) => p.known[id]).length;
  const done = isDone(l, p);
  const L = [l.id];
  const unit = l.kind === "vocab" ? "từ" : "mẫu";
  const head = (
    <div className="lh">
      <span className="badge">Bài {l.kind === "grammar" ? `NP${l.id - 100}` : l.id}</span>
      <h3>{l.title}</h3>
      <span className={"kind" + (l.kind === "grammar" ? " g" : "")}>{l.kind === "grammar" ? "Ngữ pháp" : "Từ vựng"}</span>
      <span className="mut">{ids.length} {unit} · số {l.range[0]}–{l.range[1]}</span>
    </div>
  );
  if (!ids.length)
    return (
      <article className="glass lesson">
        {head}
        <p className="mut">Đang chuẩn bị dữ liệu cho bài này…</p>
      </article>
    );

  const games =
    l.kind === "vocab" ? (
      <>
        <button className="act" onClick={() => go({ name: "flash", lessons: L })}><b>Flashcard</b><small>Lật thẻ, tự chấm nhớ hay chưa</small></button>
        <button className="act" onClick={() => go({ name: "match", lessons: L })}><b>Ghép cặp</b><small>Nối từ với nghĩa, tính giờ</small></button>
        <button className="act" onClick={() => go({ name: "speed", lessons: L })}><b>Đúng hay sai?</b><small>Phản xạ nhanh trong 6 giây</small></button>
      </>
    ) : (
      <>
        <button className="act" onClick={() => go({ name: "flash", lessons: L })}><b>Thẻ mẫu ngữ pháp</b><small>Cách nối, nghĩa, sắc thái, ví dụ</small></button>
        <button className="act" onClick={() => go({ name: "match", lessons: L })}><b>Ghép mẫu – nghĩa</b><small>Nối mẫu câu với nghĩa</small></button>
        <button className="act" onClick={() => go({ name: "gquiz", lessons: L, mode: "fill" })}><b>Điền mẫu vào câu</b><small>Chọn mẫu đúng cho chỗ trống</small></button>
        <button className="act" onClick={() => go({ name: "gquiz", lessons: L, mode: "order" })}><b>Sắp xếp câu ★</b><small>Giống đề JLPT</small></button>
      </>
    );

  if (!done)
    return (
      <article className="glass lesson">
        {head}
        <div className="prog"><i style={{ width: `${(known / ids.length) * 100}%` }} /></div>
        <span className="mut">Đã thuộc {known}/{ids.length} thẻ</span>
        <div className="acts">{games}</div>
        <button
          className="done-b"
          onClick={() => {
            setDone(l.id, true);
            toast(`Đã chuyển “${l.title}” sang “Đã học”. Giờ bạn có thể ôn tập bài này.`);
          }}
        >
          ✓ Tôi học xong bài này
        </button>
      </article>
    );

  return (
    <article className="glass lesson old">
      {head}
      <div className="acts">
        <button
          className="act main"
          onClick={() => go(l.kind === "vocab" ? { name: "setup", lessons: L } : { name: "gquiz", lessons: L, mode: "mix" })}
        >
          <b>Ôn tập</b>
          <small>{l.kind === "vocab" ? "6 dạng trắc nghiệm, có nghe" : "Điền mẫu + sắp xếp câu ★"}</small>
        </button>
        {games}
      </div>
      <button
        className="undo"
        onClick={() => {
          setDone(l.id, false);
          toast(`“${l.title}” đã về “Đang học”.`);
        }}
      >
        Đưa về “Đang học”
      </button>
    </article>
  );
}

export function LessonsPage() {
  useTitle("Học bài");
  const go = useGo();
  const p = useProgress();
  const learning = LESSONS.filter((l) => !isDone(l, p));
  const learned = LESSONS.filter((l) => isDone(l, p));
  const learnedVocab = learned.filter((l) => l.kind === "vocab");
  const learnedGrammar = learned.filter((l) => l.kind === "grammar");
  return (
    <section className="wrap screen">
      <PageHeader title="Học bài" sub="Học bài mới bằng flashcard và trò chơi, bấm “Học xong” để chuyển sang ôn tập." />
      <div className="sh"><h2>Đang học</h2><span>{learning.length}</span></div>
      {learning.length ? learning.map((l) => <LessonCard key={l.id} l={l} go={go} />) : (
        <div className="glass empty">Chưa có bài mới. Gửi thêm ảnh từ vựng để tạo bài tiếp theo.</div>
      )}
      <div className="sh"><h2>Đã học</h2><span>{learned.length}</span></div>
      <div className="row" style={{ marginTop: 0, marginBottom: 14 }}>
        {learnedVocab.length > 1 && (
          <button className="go" style={{ margin: 0 }} onClick={() => go({ name: "setup", lessons: learnedVocab.map((l) => l.id) })}>
            Ôn tất cả từ vựng đã học ({learnedVocab.flatMap(lessonItemIds).length} từ)
          </button>
        )}
        {learnedGrammar.length > 1 && (
          <button className="sec" onClick={() => go({ name: "gquiz", lessons: learnedGrammar.map((l) => l.id), mode: "mix" })}>
            Ôn tất cả ngữ pháp đã học ({learnedGrammar.flatMap(lessonItemIds).length} mẫu)
          </button>
        )}
      </div>
      {learned.length ? learned.map((l) => <LessonCard key={l.id} l={l} go={go} />) : (
        <div className="glass empty">Chưa có bài nào học xong.</div>
      )}
    </section>
  );
}
