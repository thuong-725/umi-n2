import { useState } from "react";
import { EFFECTS } from "../components/Effects";
import { Chips, LANG_LABEL, toast } from "../components/ui";
import { Modal, PageHeader } from "../components/kit";
import { speak, useSpeech } from "../lib/speech";
import { getProgress, resetProgress, setSettings, useProgress } from "../lib/progressStore";
import type { Settings as S } from "../lib/storage";
import type { Lang } from "../lib/types";
import { useTitle } from "../layout/Layout";

/** Các mục cài đặt học (trang /cai-dat). */
export function SettingsSections() {
  const { settings: s } = useProgress();
  const { available, voice } = useSpeech();
  return (
    <section className="glass card">
      <h2>Cài đặt học</h2>
      <div className="set-row">
        <div className="lbl">Ngôn ngữ nghĩa chính</div>
        <Chips<Lang> items={[["vi", "Tiếng Việt"], ["en", "English"], ["zh", "中文"]]} value={s.lang} onChange={(lang) => setSettings({ lang })} />
        <p className="vi">Lời giải và mặt sau flashcard luôn có đủ {Object.values(LANG_LABEL).join(" / ")} (bấm để mở/thu gọn).</p>
      </div>
      <div className="set-row">
        <div className="lbl">Giao diện</div>
        <Chips<S["theme"]> items={[["auto", "Theo máy"], ["light", "☀️ Sáng"], ["dark", "🌙 Tối"]]} value={s.theme} onChange={(theme) => setSettings({ theme })} />
      </div>
      <div className="set-row">
        <div className="lbl">Chủ đề màu</div>
        <Chips<S["skin"]>
          items={[["sakura", "🌸 Hoa anh đào (hồng)"], ["ocean", "🌊 Biển cả (xanh)"]]}
          value={s.skin}
          onChange={(skin) =>
            // Đổi chủ đề thì đổi luôn hiệu ứng nền đi kèm (nếu đang dùng hiệu ứng của chủ đề kia).
            setSettings({ skin, ...(s.effect === "sakura" || s.effect === "ocean" ? { effect: skin } : {}) })
          }
        />
      </div>
      <div className="set-row">
        <div className="lbl">Hiệu ứng nền</div>
        <Chips<S["effect"]>
          items={EFFECTS}
          value={s.effect}
          // Hiệu ứng Biển cả / Hoa anh đào đi kèm luôn bảng màu tương ứng (nút, chữ, menu).
          onChange={(effect) => setSettings({ effect, ...(effect === "ocean" || effect === "sakura" ? { skin: effect } : {}) })}
        />
      </div>
      <div className="set-row">
        <div className="lbl">Phát âm tiếng Nhật</div>
        {available ? (
          <>
            <Chips<S["rate"]>
              items={[[0.7, "Chậm 0.7"], [0.85, "Vừa 0.85"], [1, "Thường 1.0"]]}
              value={s.rate}
              onChange={(rate) => {
                setSettings({ rate });
                setTimeout(() => speak("ゆっくり話してください"), 50);
              }}
            />
            <label className="switch">
              <input type="checkbox" checked={s.autoRead} onChange={(e) => setSettings({ autoRead: e.target.checked })} />
              Tự đọc từ khi lật thẻ / sang câu mới
            </label>
            <p className="vi">Giọng đang dùng: {voice?.name}</p>
          </>
        ) : (
          <p className="notice">Máy/trình duyệt này chưa có giọng đọc tiếng Nhật nên các nút 🔊 và dạng bài nghe được ẩn. Trên iPhone/Mac hãy cài giọng Kyoko hoặc Otoya (Cài đặt → Trợ năng → Nội dung được đọc → Giọng nói → Tiếng Nhật); trên Android/Chrome dùng giọng Google 日本語.</p>
        )}
      </div>
    </section>
  );
}

/** Xuất dữ liệu và đặt lại tiến độ. */
export function DataSection() {
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const exportJson = () => {
    const data = { app: "Umi", exportedAt: new Date().toISOString(), progress: getProgress() };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: "application/json" });
    const a = document.createElement("a");
    a.href = URL.createObjectURL(blob);
    a.download = `umi-tien-do-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };
  const doReset = async () => {
    setBusy(true);
    try {
      await resetProgress();
      toast("Đã đặt lại toàn bộ tiến độ.");
      setStep(0);
    } catch (e) {
      toast(e instanceof Error ? e.message : "Có lỗi xảy ra, thử lại nhé.");
    } finally {
      setBusy(false);
    }
  };
  return (
    <section className="glass card">
      <h2>Dữ liệu học</h2>
      <p className="mut sm">Tải về toàn bộ tiến độ (từ đã thuộc, lịch ôn, lịch sử luyện tập) dưới dạng file JSON.</p>
      <div className="row" style={{ marginTop: 8 }}>
        <button className="sec" onClick={exportJson}>⬇ Xuất dữ liệu (JSON)</button>
        <button className="danger" onClick={() => setStep(1)}>Đặt lại tiến độ…</button>
      </div>
      <Modal
        open={step === 1}
        title="Đặt lại toàn bộ tiến độ?"
        onClose={() => setStep(0)}
        actions={<><button className="sec" onClick={() => setStep(0)}>Huỷ</button><button className="danger" onClick={() => setStep(2)}>Tiếp tục</button></>}
      >
        Mọi từ đã thuộc, lịch ôn tập, bài đã xong và lịch sử luyện tập sẽ bị xoá trên máy này. Cài đặt được giữ lại.
      </Modal>
      <Modal
        open={step === 2}
        title="Bạn chắc chắn chứ?"
        onClose={() => setStep(0)}
        actions={<><button className="sec" onClick={() => setStep(0)}>Không, giữ lại</button><button className="danger" disabled={busy} onClick={doReset}>{busy ? "Đang xoá…" : "Xoá vĩnh viễn"}</button></>}
      >
        Thao tác này <b>không thể hoàn tác</b>. Bạn có thể xuất dữ liệu ra file JSON trước để giữ một bản.
      </Modal>
    </section>
  );
}

export function Settings() {
  useTitle("Cài đặt");
  return (
    <div className="wrap screen narrow">
      <PageHeader title="Cài đặt" />
      <SettingsSections />
      <DataSection />
    </div>
  );
}
