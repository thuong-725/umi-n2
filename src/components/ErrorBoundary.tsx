import { Component, type ReactNode } from "react";
import { ErrorState } from "./kit";

/** Một trang bị lỗi thì chỉ trang đó báo lỗi, menu và phần còn lại vẫn dùng được. */
export class ErrorBoundary extends Component<{ children: ReactNode; resetKey: string }, { error: Error | null; key: string }> {
  state = { error: null as Error | null, key: this.props.resetKey };
  static getDerivedStateFromError(error: Error) {
    return { error };
  }
  static getDerivedStateFromProps(p: { resetKey: string }, s: { error: Error | null; key: string }) {
    return p.resetKey !== s.key ? { error: null, key: p.resetKey } : null;
  }
  componentDidCatch(e: Error) {
    console.error(e);
  }
  render() {
    if (this.state.error)
      return (
        <div className="wrap screen">
          <ErrorState message="Trang này gặp lỗi khi hiển thị. Tiến độ học của bạn vẫn được giữ nguyên." onRetry={() => location.reload()} />
        </div>
      );
    return this.props.children;
  }
}
