import { useCallback, useEffect, useState } from "react";
import { Effects } from "./components/Effects";
import { Toast } from "./components/ui";
import { stopSpeech, useSpeech } from "./lib/speech";
import { useProgress } from "./lib/store";
import type { Screen } from "./nav";
import { Flash } from "./screens/Flash";
import { GrammarQuiz } from "./screens/GrammarQuiz";
import { Home } from "./screens/Home";
import { Match } from "./screens/Match";
import { Quiz, ReviewSetup } from "./screens/Review";
import { Settings } from "./screens/Settings";
import { Speed } from "./screens/Speed";

const Branch = () => (
  <svg className="branch" viewBox="0 0 160 120" aria-hidden="true">
    <path d="M5 110 C50 90 70 60 150 20" stroke="#8a5a6a" strokeWidth="5" fill="none" strokeLinecap="round" />
    <path d="M70 72 C80 50 95 45 110 40" stroke="#8a5a6a" strokeWidth="3" fill="none" strokeLinecap="round" />
    <g fill="#f7a8c4">
      <circle cx="150" cy="20" r="11" /><circle cx="112" cy="38" r="10" /><circle cx="60" cy="78" r="9" />
      <circle cx="92" cy="58" r="8" /><circle cx="30" cy="98" r="7" />
    </g>
    <g fill="#fff" opacity=".8">
      <circle cx="150" cy="20" r="3" /><circle cx="112" cy="38" r="3" /><circle cx="60" cy="78" r="2.5" />
    </g>
  </svg>
);

export function App() {
  const { settings } = useProgress();
  const { ready, available } = useSpeech();
  const [screen, setScreen] = useState<Screen>(() => (history.state?.screen as Screen) ?? { name: "home" });

  // Nút Back của trình duyệt/điện thoại quay về màn trước
  const go = useCallback((s: Screen) => {
    stopSpeech();
    if (s.name === "home") history.replaceState({ screen: s }, "");
    else history.pushState({ screen: s }, "");
    setScreen(s);
    window.scrollTo(0, 0);
  }, []);
  useEffect(() => {
    if (!history.state) history.replaceState({ screen: { name: "home" } }, "");
    const pop = (e: PopStateEvent) => {
      stopSpeech();
      setScreen((e.state?.screen as Screen) ?? { name: "home" });
    };
    addEventListener("popstate", pop);
    return () => removeEventListener("popstate", pop);
  }, []);

  useEffect(() => {
    const el = document.documentElement;
    if (settings.theme === "auto") el.removeAttribute("data-theme");
    else el.setAttribute("data-theme", settings.theme);
  }, [settings.theme]);

  const s = screen;
  let body;
  switch (s.name) {
    case "home": body = <Home go={go} />; break;
    case "settings": body = <Settings go={go} />; break;
    case "flash": body = <Flash key={s.lessons.join()} lessons={s.lessons} go={go} />; break;
    case "match": body = <Match key={s.lessons.join()} lessons={s.lessons} go={go} />; break;
    case "speed": body = <Speed key={s.lessons.join()} lessons={s.lessons} go={go} />; break;
    case "setup": body = <ReviewSetup lessons={s.lessons} go={go} />; break;
    case "quiz": body = <Quiz key={s.ids.join() + s.mode} {...s} go={go} />; break;
    case "gquiz": body = <GrammarQuiz key={s.lessons.join() + s.mode} {...s} go={go} />; break;
  }

  return (
    <>
      <Effects effect={settings.effect} />
      <header className="wrap">
        <Branch />
        <h1>Học N2 theo bài</h1>
        <p>Từ vựng và ngữ pháp N2: học bài mới bằng flashcard và trò chơi, bấm “Học xong” để chuyển sang ôn tập.</p>
        <div className="hdr-tools">
          {s.name !== "settings" && <button className="icon-btn" onClick={() => go({ name: "settings" })} aria-label="Cài đặt">⚙️ Cài đặt</button>}
        </div>
        {ready && !available && (
          <p className="notice">🔇 Máy này chưa có giọng đọc tiếng Nhật nên tạm ẩn phần nghe. Xem hướng dẫn cài giọng trong ⚙️ Cài đặt.</p>
        )}
      </header>
      <main>{body}</main>
      <Toast />
    </>
  );
}
