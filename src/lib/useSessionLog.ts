import { useRef } from "react";
import { addSession, newId } from "./progressStore";

/** Ghi lại một lần luyện tập vào lịch sử khi làm xong (mỗi lượt chỉ lưu một lần). */
export function useSessionLog() {
  const started = useRef(new Date().toISOString());
  const by = useRef<Record<string, { c: number; t: number }>>({});
  const saved = useRef(false);
  return {
    mark(type: string, ok: boolean) {
      const b = (by.current[type] ??= { c: 0, t: 0 });
      b.t++;
      if (ok) b.c++;
    },
    reset() {
      started.current = new Date().toISOString();
      by.current = {};
      saved.current = false;
    },
    save(info: { mode: string; title: string; lessonIds: number[]; total: number; correct: number; wrongIds: string[] }) {
      if (saved.current || !info.total) return;
      saved.current = true;
      addSession({ id: newId(), ...info, startedAt: started.current, finishedAt: new Date().toISOString(), byType: by.current });
    },
  };
}
