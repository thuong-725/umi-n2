import { Link } from "react-router-dom";
import { ALL_WORDS, LESSONS, lessonItemIds } from "../data";
import { ProgressBar, Stat } from "../components/kit";
import { TodayCard, WeekChart } from "../components/TodayCard";
import { useAuth } from "../lib/auth";
import { isDone, streak, useProgress } from "../lib/progressStore";
import { dayKey } from "../lib/util";
import { useTitle } from "../layout/Layout";

const SHORTCUTS = [
  { to: "/hoc-bai", icon: "📚", t: "Học bài", d: "Bài mới, flashcard, trò chơi" },
  { to: "/tu-vung", icon: "🔤", t: "Từ vựng", d: "Tra cứu mọi từ đã có" },
  { to: "/ngu-phap", icon: "📝", t: "Ngữ pháp", d: "110 mẫu N2 theo bài" },
  { to: "/can-on", icon: "🔁", t: "Từ cần ôn", d: "Đến hạn, hay sai, chưa thuộc" },
  { to: "/kanji", icon: "字", t: "Kanji", d: "455 chữ Hán N2 theo chương" },
  { to: "/chuyen-de", icon: "🧩", t: "Chuyên đề", d: "Katakana, từ láy, từ dễ nhầm" },
  { to: "/luyen-tap", icon: "🎯", t: "Luyện tập", d: "Trắc nghiệm, nghe, thi thử" },
  { to: "/luyen-nghe", icon: "🎧", t: "Luyện nghe", d: "Hội thoại, đề JLPT, nhạc giải trí" },
];

function ContinueCard() {
  const p = useProgress();
  const l = LESSONS.find((x) => x.id === p.recent && !isDone(x, p)) ?? LESSONS.find((x) => !isDone(x, p) && lessonItemIds(x).length);
  if (!l)
    return (
      <section className="glass card cont">
        <h2>Tiếp tục học</h2>
        <p className="mut">Bạn đã học xong mọi bài hiện có 🎉 Hãy ôn tập hoặc thi thử.</p>
        <Link className="btn go" to="/luyen-tap">Đi luyện tập</Link>
      </section>
    );
  const ids = lessonItemIds(l);
  const known = ids.filter((id) => p.known[id]).length;
  return (
    <section className="glass card cont">
      <h2>Tiếp tục học</h2>
      <div className="cont-l">
        <span className="badge">Bài {l.kind === "grammar" ? `NP${l.id - 100}` : l.id}</span>
        <b>{l.title}</b>
      </div>
      <ProgressBar value={known} max={ids.length} label="Tiến độ bài" />
      <span className="mut">Đã thuộc {known}/{ids.length} {l.kind === "vocab" ? "từ" : "mẫu"}</span>
      <Link className="btn go" to={`/hoc-bai/${l.id}`}>Học tiếp →</Link>
    </section>
  );
}

export function HomePage() {
  useTitle("Trang chủ");
  const p = useProgress();
  const { user } = useAuth();
  const vocabIds = ALL_WORDS.map((w) => w.id);
  const knownWords = vocabIds.filter((id) => p.known[id]).length;
  const doneN = LESSONS.filter((l) => isDone(l, p)).length;
  const s = streak(p, dayKey());
  return (
    <div className="wrap screen home">
      <div className="hello">
        <h1>Chào {user?.displayName ?? "Umi"} 🌸</h1>
        <p>Hôm nay mình học tiếp nhé. Mỗi ngày một chút là đủ.</p>
      </div>
      <div className="home-top">
        <TodayCard />
        <ContinueCard />
      </div>
      <h2 className="sec-h">Thống kê nhanh</h2>
      <div className="stats">
        <Stat icon="🌱" value={<>{knownWords}<small>/{vocabIds.length}</small></>} label="từ đã thuộc" />
        <Stat icon="✅" value={<>{doneN}<small>/{LESSONS.length}</small></>} label="bài đã xong" />
        <Stat icon="🔥" value={s} label="ngày học liên tiếp" />
        <div className="glass stat chart-st">
          <WeekChart />
          <div className="l">số từ đã ôn 7 ngày qua</div>
        </div>
      </div>
      <h2 className="sec-h">Đi tới</h2>
      <div className="shortcuts">
        {SHORTCUTS.map((x) => (
          <Link key={x.to} to={x.to} className="glass sc">
            <span className="ico" aria-hidden="true">{x.icon}</span>
            <b>{x.t}</b>
            <small>{x.d}</small>
          </Link>
        ))}
      </div>
    </div>
  );
}
