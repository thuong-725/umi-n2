import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import { App } from "./App";
import { initSpeech } from "./lib/speech";
import { initAuth } from "./lib/auth";
import "./styles.css";

initSpeech();
void initAuth();
createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>,
);

// PWA: chỉ đăng ký service worker ở bản build (tránh cache khi đang phát triển)
if (import.meta.env.PROD && "serviceWorker" in navigator) {
  addEventListener("load", () => navigator.serviceWorker.register("/sw.js").catch(() => {}));
}
