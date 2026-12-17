import { EFFECTS } from "../components/Effects";
import { BackBar, Chips, LANG_LABEL } from "../components/ui";
import { speak, useSpeech } from "../lib/speech";
import { setSettings, useProgress } from "../lib/store";
import type { Settings as S } from "../lib/storage";
import type { Lang } from "../lib/types";
import { useTitle } from "../layout/Layout";
import { useGo } from "../nav";

export function Settings() {
  useTitle("Cài đặt");
  const go = useGo();
  const { settings: s } = useProgress();
  const { available, voice } = useSpeech();
  return (
    <section className="wrap screen">
      <BackBar onBack={() => go({ name: "home" })} />
      <h2 className="title2">Cài đặt</h2>

      <div className="set-row">
        <div className="lbl">Ngôn ngữ nghĩa chính</div>
        <Chips<Lang>
          items={[["vi", "Tiếng Việt"], ["en", "English"], ["zh", "中文"]]}
          value={s.lang}
          onChange={(lang) => setSettings({ lang })}
        />
        <p className="vi">Lời giải và mặt sau flashcard luôn có đủ {Object.values(LANG_LABEL).join(" / ")} (bấm để mở/thu gọn).</p>
      </div>

      <div className="set-row">
        <div className="lbl">Hiệu ứng nền</div>
        <Chips<S["effect"]> items={EFFECTS} value={s.effect} onChange={(effect) => setSettings({ effect })} />
      </div>

      <div className="set-row">
        <div className="lbl">Giao diện</div>
        <Chips<S["theme"]>
          items={[["auto", "Theo máy"], ["light", "☀️ Sáng"], ["dark", "🌙 Tối"]]}
          value={s.theme}
          onChange={(theme) => setSettings({ theme })}
        />
      </div>

      <div className="set-row">
        <div className="lbl">Phát âm tiếng Nhật</div>
        {available ? (
          <>
            <Chips<S["rate"]>
              items={[[0.7, "Chậm 0.7"], [0.85, "Vừa 0.85"], [1, "Thường 1.0"]]}
              value={s.rate}
              onChange={(rate) => { setSettings({ rate }); setTimeout(() => speak("ゆっくり話してください"), 50); }}
            />
            <label className="switch">
              <input type="checkbox" checked={s.autoRead} onChange={(e) => setSettings({ autoRead: e.target.checked })} />
              Tự đọc từ khi lật thẻ / sang câu mới
            </label>
            <p className="vi">Giọng đang dùng: {voice?.name}</p>
          </>
        ) : (
          <p className="notice">Máy/trình duyệt này chưa có giọng đọc tiếng Nhật nên các nút 🔊 và dạng bài nghe được ẩn. Trên iPhone/Mac hãy cài giọng Kyoko hoặc Otoya; trên Android/Chrome dùng giọng Google 日本語.</p>
        )}
      </div>
    </section>
  );
}
