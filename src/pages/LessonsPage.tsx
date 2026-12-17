import { Link, useSearchParams } from "react-router-dom";
import { LESSONS, lessonItemIds } from "../data";
import { isDone, setDone, useProgress } from "../lib/progressStore";
import type { Progress } from "../lib/storage";
import type { Lesson } from "../lib/types";
import { toast } from "../components/ui";
import { Check, EmptyState, PageHeader, ProgressBar, Tabs } from "../components/kit";
import { useTitle } from "../layout/Layout";

export const lessonLabel = (l: Lesson) => (l.kind === "grammar" ? `NP${l.id - 100}` : String(l.id));
export const unitOf = (l: Lesson) => (l.kind === "vocab" ? "từ" : "mẫu");

export function toggleDone(l: Lesson, done: boolean) {
  setDone(l.id, done);
  toast(done ? `Đã đánh dấu “${l.title}” là đã xong ✓` : `“${l.title}” đã về “Đang học”.`);
}

function LessonRow({ l, p }: { l: Lesson; p: Progress }) {
  const ids = lessonItemIds(l);
  const known = ids.filter((id) => p.known[id]).length;
  const done = isDone(l, p);
  return (
    <article className={"glass lrow" + (done ? " done" : "")}>
      <Link to={`/hoc-bai/${l.id}`} className="lrow-main">
        <span className="badge">Bài {lessonLabel(l)}</span>
        <span className="lrow-t">
          <b>{l.title}</b>
          <span className="lrow-meta">
            <span className={"kind" + (l.kind === "grammar" ? " g" : "")}>{l.kind === "grammar" ? "Ngữ pháp" : "Từ vựng"}</span>
            <span>{ids.length} {unitOf(l)}</span>
            {done && <span className="done-tag">✓ Đã xong</span>}
          </span>
          <ProgressBar value={known} max={ids.length || 1} label={`Tiến độ bài ${lessonLabel(l)}`} />
          <span className="mut sm">Đã thuộc {known}/{ids.length}</span>
        </span>
      </Link>
      <Check checked={done} onChange={(v) => toggleDone(l, v)} label={`Đánh dấu bài ${lessonLabel(l)} đã xong`}>
        <span className="chk-t">Đã xong</span>
      </Check>
    </article>
  );
}

type Filter = "all" | "learning" | "done" | "vocab" | "grammar";

export function LessonsPage() {
  useTitle("Học bài");
  const p = useProgress();
  const [sp, setSp] = useSearchParams();
  const f = (sp.get("loc") as Filter) || "all";
  const setF = (v: Filter) => setSp(v === "all" ? {} : { loc: v }, { replace: true });

  const learning = LESSONS.filter((l) => !isDone(l, p));
  const learned = LESSONS.filter((l) => isDone(l, p));
  const learnedVocab = learned.filter((l) => l.kind === "vocab");
  const learnedGrammar = learned.filter((l) => l.kind === "grammar");
  const list =
    f === "learning" ? learning : f === "done" ? learned : f === "vocab" ? LESSONS.filter((l) => l.kind === "vocab") : f === "grammar" ? LESSONS.filter((l) => l.kind === "grammar") : null;

  const reviewAll = (
    <div className="row" style={{ marginTop: 0 }}>
      {learnedVocab.length > 1 && (
        <Link className="btn go" style={{ marginTop: 0 }} to={`/on-tap?bai=${learnedVocab.map((l) => l.id).join(",")}`}>
          Ôn tất cả từ vựng đã học ({learnedVocab.flatMap(lessonItemIds).length} từ)
        </Link>
      )}
      {learnedGrammar.length > 1 && (
        <Link className="btn sec" to={`/on-tap-ngu-phap?bai=${learnedGrammar.map((l) => l.id).join(",")}&dang=mix`}>
          Ôn tất cả ngữ pháp đã học ({learnedGrammar.flatMap(lessonItemIds).length} mẫu)
        </Link>
      )}
    </div>
  );

  return (
    <div className="wrap screen">
      <PageHeader title="Học bài" sub="Học bài mới bằng flashcard và trò chơi, tích “Đã xong” để chuyển bài sang ôn tập." />
      <Tabs<Filter>
        label="Lọc bài"
        value={f}
        onChange={setF}
        items={[
          ["all", `Tất cả (${LESSONS.length})`],
          ["learning", `Đang học (${learning.length})`],
          ["done", `Đã xong (${learned.length})`],
          ["vocab", "Từ vựng"],
          ["grammar", "Ngữ pháp"],
        ]}
      />
      {list ? (
        <>
          {f === "done" && reviewAll}
          <div className="lrows">
            {list.length ? list.map((l) => <LessonRow key={l.id} l={l} p={p} />) : (
              <EmptyState icon={f === "done" ? "📗" : "🎉"} title={f === "done" ? "Chưa có bài nào học xong" : "Không còn bài nào đang học"}>
                {f === "done" ? "Học xong một bài thì tích “Đã xong” để chuyển sang ôn tập." : "Bạn đã học xong mọi bài hiện có. Hãy ôn tập hoặc thi thử."}
              </EmptyState>
            )}
          </div>
        </>
      ) : (
        <>
          <div className="sh"><h2>Đang học</h2><span>{learning.length}</span></div>
          <div className="lrows">
            {learning.length ? learning.map((l) => <LessonRow key={l.id} l={l} p={p} />) : (
              <EmptyState icon="🎉" title="Chưa có bài mới">Gửi thêm danh sách từ để tạo bài tiếp theo.</EmptyState>
            )}
          </div>
          <div className="sh"><h2>Đã học</h2><span>{learned.length}</span></div>
          {reviewAll}
          <div className="lrows">
            {learned.length ? learned.map((l) => <LessonRow key={l.id} l={l} p={p} />) : (
              <EmptyState icon="📗" title="Chưa có bài nào học xong" />
            )}
          </div>
        </>
      )}
    </div>
  );
}
