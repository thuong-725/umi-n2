import { useSyncExternalStore } from "react";
import { getProgress } from "./progressStore";

/** Giọng tiếng Nhật chất lượng cao, xếp theo thứ tự ưu tiên. */
const PREFERRED = [/kyoko/i, /otoya/i, /o-ren/i, /google.*日本語/i, /nanami/i, /keita/i, /haruka/i, /ayumi/i, /ichiro/i, /hattori/i];

type SpeechState = { ready: boolean; available: boolean; voice: SpeechSynthesisVoice | null };
let st: SpeechState = { ready: false, available: false, voice: null };
const listeners = new Set<() => void>();
const emit = () => listeners.forEach((l) => l());

const synth = (): SpeechSynthesis | null =>
  typeof window !== "undefined" && "speechSynthesis" in window ? window.speechSynthesis : null;

function score(v: SpeechSynthesisVoice): number {
  const i = PREFERRED.findIndex((r) => r.test(v.name));
  let s = i === -1 ? 0 : 100 - i;
  if (/premium|enhanced|natural|neural/i.test(v.name)) s += 50;
  if (v.localService) s += 1;
  return s;
}

function pickVoice() {
  const s = synth();
  if (!s) return;
  const ja = s.getVoices().filter((v) => v.lang.replace("_", "-").toLowerCase().startsWith("ja"));
  ja.sort((a, b) => score(b) - score(a));
  st = { ready: true, available: ja.length > 0, voice: ja[0] ?? null };
  emit();
}

export function initSpeech() {
  const s = synth();
  if (!s) {
    st = { ready: true, available: false, voice: null };
    emit();
    return;
  }
  pickVoice();
  s.addEventListener?.("voiceschanged", pickVoice);
  // Một số trình duyệt tải danh sách giọng chậm: chờ tối đa ~2 giây rồi mới kết luận.
  if (!st.available) {
    st = { ...st, ready: false };
    setTimeout(() => {
      pickVoice();
      if (!st.ready) st = { ...st, ready: true };
      emit();
    }, 2000);
  }

  // iOS: âm thanh chỉ phát được sau một cử chỉ của người dùng.
  // Lần chạm đầu tiên phát một câu rỗng để "mở khóa".
  const unlock = () => {
    try {
      const u = new SpeechSynthesisUtterance(" ");
      u.volume = 0;
      s.speak(u);
    } catch {
      /* bỏ qua */
    }
    window.removeEventListener("pointerdown", unlock);
    window.removeEventListener("keydown", unlock);
  };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
}

export function speak(text: string, opts: { slow?: boolean } = {}) {
  const s = synth();
  if (!s || !st.available || !text) return;
  s.cancel();
  const u = new SpeechSynthesisUtterance(text);
  u.lang = "ja-JP";
  if (st.voice) u.voice = st.voice;
  const rate = getProgress().settings.rate;
  u.rate = opts.slow ? Math.min(rate, 0.85) * 0.75 : rate;
  s.speak(u);
}

export function stopSpeech() {
  synth()?.cancel();
}

export const useSpeech = () =>
  useSyncExternalStore(
    (l) => {
      listeners.add(l);
      return () => listeners.delete(l);
    },
    () => st,
  );
