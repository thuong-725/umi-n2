import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./layout/Layout";
import { LessonActivity, MultiGrammar, MultiReview, QuizPage } from "./pages/Activity";
import { HomePage } from "./pages/HomePage";
import { LessonsPage } from "./pages/LessonsPage";
import { NotFound, Soon } from "./pages/Placeholder";
import { Settings } from "./screens/Settings";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="hoc-bai" element={<LessonsPage />} />
          <Route path="hoc-bai/:id/:act" element={<LessonActivity />} />
          <Route path="on-tap" element={<MultiReview />} />
          <Route path="on-tap-ngu-phap" element={<MultiGrammar />} />
          <Route path="lam-bai" element={<QuizPage />} />
          <Route path="cai-dat" element={<Settings />} />
          <Route path="tu-vung" element={<Soon title="Từ vựng" icon="🔤" note="Tra cứu toàn bộ từ vựng sẽ có ở giai đoạn 4." />} />
          <Route path="ngu-phap" element={<Soon title="Ngữ pháp" icon="📝" note="Danh sách mẫu ngữ pháp sẽ có ở giai đoạn 4. Hiện bạn học ngữ pháp trong mục Học bài." />} />
          <Route path="can-on" element={<Soon title="Từ cần ôn" icon="🔁" note="Sẽ có ở giai đoạn 5. Hiện bạn ôn từ đến hạn bằng nút “Ôn ngay” ở trang chủ." />} />
          <Route path="luyen-tap/*" element={<Soon title="Luyện tập" icon="🎯" note="Sẽ có ở giai đoạn 5. Hiện bạn luyện tập qua nút “Ôn tập” ở từng bài đã học." />} />
          <Route path="dang-nhap" element={<Soon title="Đăng nhập" icon="🔑" note="Đăng nhập bằng Supabase sẽ có ở giai đoạn 6. Hiện tiến độ được lưu trên máy này." />} />
          <Route path="dang-ky" element={<Soon title="Đăng ký" icon="✨" note="Đăng ký tài khoản sẽ có ở giai đoạn 6." />} />
          <Route path="tai-khoan" element={<Soon title="Tài khoản" icon="👤" note="Sẽ có ở giai đoạn 7." />} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
