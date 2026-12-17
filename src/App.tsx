import { BrowserRouter, Route, Routes } from "react-router-dom";
import { Layout } from "./layout/Layout";
import { LessonActivity, MultiGrammar, MultiReview, QuizPage } from "./pages/Activity";
import { HomePage } from "./pages/HomePage";
import { LessonsPage } from "./pages/LessonsPage";
import { LessonDetail } from "./pages/LessonDetail";
import { VocabPage, WordPage } from "./pages/VocabPage";
import { GrammarPage, GrammarPointPage } from "./pages/GrammarPage";
import { KanjiDetail, KanjiPage } from "./pages/KanjiPage";
import { TopicPage, TopicsPage } from "./pages/TopicsPage";
import { ListeningPage } from "./pages/ListeningPage";
import { NeedReviewPage } from "./pages/NeedReview";
import { ExamPage, HistoryPage, PracticePage, SessionPage } from "./pages/Practice";
import { ForgotPage, LoginPage, RegisterPage, RequireAuth, ResetPage } from "./pages/Auth";
import { AccountPage } from "./pages/Account";
import { NotFound } from "./pages/Placeholder";
import { Settings } from "./screens/Settings";

export function App() {
  return (
    <BrowserRouter>
      <Routes>
        <Route element={<Layout />}>
          <Route index element={<HomePage />} />
          <Route path="hoc-bai" element={<LessonsPage />} />
          <Route path="hoc-bai/:id" element={<LessonDetail />} />
          <Route path="hoc-bai/:id/:act" element={<LessonActivity />} />
          <Route path="on-tap" element={<MultiReview />} />
          <Route path="on-tap-ngu-phap" element={<MultiGrammar />} />
          <Route path="lam-bai" element={<QuizPage />} />
          <Route path="cai-dat" element={<Settings />} />
          <Route path="tu-vung" element={<VocabPage />} />
          <Route path="tu-vung/:id" element={<WordPage />} />
          <Route path="ngu-phap" element={<GrammarPage />} />
          <Route path="ngu-phap/:id" element={<GrammarPointPage />} />
          <Route path="kanji" element={<KanjiPage />} />
          <Route path="kanji/:char" element={<KanjiDetail />} />
          <Route path="chuyen-de" element={<TopicsPage />} />
          <Route path="chuyen-de/:slug" element={<TopicPage />} />
          <Route path="luyen-nghe" element={<ListeningPage />} />
          <Route path="can-on" element={<NeedReviewPage />} />
          <Route path="luyen-tap" element={<PracticePage />} />
          <Route path="luyen-tap/thi-thu" element={<ExamPage />} />
          <Route path="luyen-tap/lich-su" element={<HistoryPage />} />
          <Route path="luyen-tap/lich-su/:sid" element={<SessionPage />} />
          <Route path="dang-nhap" element={<LoginPage />} />
          <Route path="dang-ky" element={<RegisterPage />} />
          <Route path="quen-mat-khau" element={<ForgotPage />} />
          <Route path="dat-lai-mat-khau" element={<ResetPage />} />
          <Route path="tai-khoan" element={<RequireAuth><AccountPage /></RequireAuth>} />
          <Route path="*" element={<NotFound />} />
        </Route>
      </Routes>
    </BrowserRouter>
  );
}
