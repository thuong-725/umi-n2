import { Link } from "react-router-dom";
import { EmptyState, PageHeader } from "../components/kit";
import { useTitle } from "../layout/Layout";

/** Trang sẽ làm ở giai đoạn sau. */
export function Soon({ title, icon, note }: { title: string; icon: string; note: string }) {
  useTitle(title);
  return (
    <div className="wrap screen">
      <PageHeader title={title} />
      <EmptyState icon={icon} title="Trang này đang được xây dựng">
        <p>{note}</p>
        <p><Link className="btn go" to="/hoc-bai">Về Học bài</Link></p>
      </EmptyState>
    </div>
  );
}

export function NotFound() {
  useTitle("Không tìm thấy");
  return (
    <div className="wrap screen">
      <EmptyState icon="🍃" title="Không tìm thấy trang này">
        <p>Đường dẫn có thể đã đổi. Hãy quay về trang chủ nhé.</p>
        <p><Link className="btn go" to="/">Về trang chủ</Link></p>
      </EmptyState>
    </div>
  );
}
