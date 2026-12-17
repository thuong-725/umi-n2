import { useEffect, useState, type FormEvent } from "react";
import { useSearchParams } from "react-router-dom";
import { addTrack, play, playAll, removeTrack, renameTrack, tracksOf, usePlayer, type ListenCat, type Track } from "../lib/player";
import { fetchYtTitle, loadYouTubeApi, ytThumb } from "../lib/youtube";
import { EmptyState, PageHeader, Tabs } from "../components/kit";
import { toast } from "../components/ui";
import { useTitle } from "../layout/Layout";

const INFO: Record<ListenCat, { t: string; d: string; empty: string }> = {
  nghe: {
    t: "🎧 Luyện nghe tiếng Nhật",
    d: "Video hội thoại, tin tức, podcast… Có chỉnh tốc độ phát (0.75× – 1.25×) để nghe chậm lại.",
    empty: "Dán link video luyện nghe (YouTube) vào ô phía trên để bắt đầu.",
  },
  nhac: {
    t: "🎵 Nhạc chill",
    d: "Bật nhạc rồi cứ chuyển sang học Từ vựng, Kanji… nhạc vẫn chạy ở góc màn hình.",
    empty: "Dán link bài nhạc hoặc playlist YouTube vào ô phía trên.",
  },
};

function AddForm({ cat }: { cat: ListenCat }) {
  const [url, setUrl] = useState("");
  const [title, setTitle] = useState("");
  const [busy, setBusy] = useState(false);
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    if (!url.trim() || busy) return;
    setBusy(true);
    let name = title.trim();
    const probe = addTrack(url, name || "…", cat);
    if (typeof probe === "string") {
      setBusy(false);
      return toast(probe);
    }
    if (!name) name = (await fetchYtTitle(probe.ref)) ?? (probe.ref.kind === "playlist" ? "Playlist YouTube" : "Video YouTube");
    renameTrack(probe.key, name);
    setUrl("");
    setTitle("");
    setBusy(false);
    toast("Đã thêm vào danh sách ✓");
  };
  return (
    <form className="glass card ln-add" onSubmit={submit}>
      <label className="ln-f">
        <span>Link YouTube (video hoặc playlist)</span>
        <input type="url" inputMode="url" required value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://www.youtube.com/watch?v=…" />
      </label>
      <label className="ln-f">
        <span>Tên hiển thị (không bắt buộc)</span>
        <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="Để trống: tự lấy tên video" />
      </label>
      <button className="btn pri" disabled={busy}>{busy ? "Đang thêm…" : "＋ Thêm"}</button>
    </form>
  );
}

function Card({ t, active, playing }: { t: Track; active: boolean; playing: boolean }) {
  const thumb = ytThumb(t.ref);
  return (
    <li className={"glass ln-card" + (active ? " on" : "")}>
      <button className="ln-play" onClick={() => play(t)} aria-label={`Phát ${t.title}`}>
        {thumb ? <img src={thumb} alt="" loading="lazy" /> : <span className="ln-ph" aria-hidden="true">🎶</span>}
        <span className="ln-ov" aria-hidden="true">{active && playing ? "♪" : "▶"}</span>
        {t.ref.kind === "playlist" && <span className="ln-tag">Playlist</span>}
      </button>
      <div className="ln-meta">
        <b title={t.title}>{t.title}</b>
        {active && <span className="st st-known">{playing ? "Đang phát" : "Tạm dừng"}</span>}
        {t.custom && (
          <button className="ln-del" aria-label={`Xoá ${t.title}`} onClick={() => { if (confirm(`Xoá “${t.title}” khỏi danh sách?`)) removeTrack(t.key); }}>
            Xoá
          </button>
        )}
      </div>
    </li>
  );
}

export function ListeningPage() {
  useTitle("Luyện nghe");
  const s = usePlayer();
  const [sp, setSp] = useSearchParams();
  const cat: ListenCat = sp.get("loai") === "nhac" ? "nhac" : "nghe";
  const list = tracksOf(cat, s.library);
  // Tải sẵn thư viện YouTube để bấm phát là chạy ngay (trình duyệt điện thoại cần thao tác bấm).
  useEffect(() => {
    loadYouTubeApi().catch(() => undefined);
  }, []);

  return (
    <div className="wrap screen">
      <PageHeader title="Luyện nghe" sub="Gắn link YouTube để luyện nghe tiếng Nhật hoặc nghe nhạc chill trong lúc học. Nhạc vẫn phát khi bạn chuyển sang trang khác." />
      <Tabs
        label="Loại"
        value={cat}
        onChange={(v) => setSp(v === "nghe" ? {} : { loai: v }, { replace: true })}
        items={[["nghe", "🎧 Luyện nghe tiếng Nhật"], ["nhac", "🎵 Nhạc chill"]]}
      />
      <p className="mut">{INFO[cat].d}</p>
      <AddForm cat={cat} />
      {list.length ? (
        <>
          <div className="row ln-acts">
            <button className="btn pri" onClick={() => playAll(cat)}>▶ Phát tất cả ({list.length})</button>
            {list.length > 1 && <button className="btn sec" onClick={() => playAll(cat, true)}>🔀 Phát ngẫu nhiên</button>}
          </div>
          <ul className="ln-grid" aria-label={INFO[cat].t}>
            {list.map((t) => <Card key={t.key} t={t} active={s.current?.key === t.key} playing={s.playing} />)}
          </ul>
        </>
      ) : (
        <EmptyState icon={cat === "nhac" ? "🎵" : "🎧"} title="Chưa có video nào">{INFO[cat].empty}</EmptyState>
      )}
      <p className="mut sm">Danh sách bạn thêm được lưu trên máy này. Video do YouTube phát; một số video không cho phát trên trang khác sẽ báo lỗi và tự chuyển bài.</p>
    </div>
  );
}
