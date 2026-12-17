# Umi · Học tiếng Nhật N2

Website học từ vựng và ngữ pháp JLPT N2 theo bài. Mọi bài tập đều bấm chọn, giao diện tiếng Việt, chạy tốt trên điện thoại và máy tính, cài được như app (PWA) và học được khi mất mạng.

- Không đăng nhập: vẫn học được, tiến độ lưu trên máy (localStorage).
- Đăng nhập (Supabase): tiến độ lưu trên tài khoản, đồng bộ mọi thiết bị.

Vite + React + TypeScript + React Router, Supabase (Auth + Postgres), Vitest, Playwright.

---

## 1. Chạy trên máy

```bash
npm install          # lần đầu
npm run dev          # mở http://localhost:5173
npm test             # unit test (Vitest)
npm run e2e          # test luồng chính bằng Playwright (dùng Chrome có sẵn trên máy)
npm run check-data   # kiểm tra dữ liệu bài học
npm run build        # bản để đưa lên mạng (tự chạy check-data trước)
```

Chưa có file `.env.local` thì app chạy ở **chế độ khách**: mọi tính năng học đều dùng được, chỉ các trang Đăng nhập / Đăng ký / Tài khoản báo “Chưa bật đăng nhập”.

## 2. Biến môi trường

Sao chép `.env.example` thành `.env.local` rồi điền:

| Biến | Lấy ở đâu | Bắt buộc |
|---|---|---|
| `VITE_SUPABASE_URL` | Supabase → Project Settings → API (Data API) → **Project URL** | có, để bật đăng nhập |
| `VITE_SUPABASE_ANON_KEY` | cùng chỗ → khoá **anon** / **publishable** (khoá công khai) | có, để bật đăng nhập |
| `VITE_ENABLE_GOOGLE` | `true` sau khi bật Google ở mục 3.2 | không |
| `E2E_EMAIL`, `E2E_PASSWORD` | một tài khoản test đã xác nhận email (chỉ dùng cho `npm run e2e`) | không |

> ⚠️ **Không bao giờ** dùng khoá `service_role` / `secret` trong app hay commit lên GitHub. App chỉ cần khoá anon; quyền truy cập được khoá bằng Row Level Security.
> `.env.local` đã nằm trong `.gitignore`.

## 3. Cài Supabase (làm một lần, khoảng 10 phút)

### 3.1. Tạo project và cơ sở dữ liệu

1. Vào **https://supabase.com** → **Start your project** → đăng nhập (bằng GitHub cho nhanh).
2. Bấm **New project**:
   - **Name**: `umi`
   - **Database Password**: bấm *Generate* rồi lưu lại vào chỗ an toàn (app không dùng tới, nhưng cần khi quản trị).
   - **Region**: *Southeast Asia (Singapore)* cho nhanh nhất ở Việt Nam.
   - Bấm **Create new project**, đợi 1–2 phút.
3. Menu bên trái → **SQL Editor** → **New query** → mở file `supabase/migrations/001_init.sql` trong dự án, chép **toàn bộ** nội dung dán vào → bấm **Run**. Thấy *Success. No rows returned* là xong.
   File này tạo 6 bảng (`profiles`, `user_settings`, `lesson_progress`, `word_progress`, `practice_sessions`, `study_days`), bật Row Level Security (mỗi người chỉ đọc/ghi dữ liệu của mình) và trigger tự tạo hồ sơ khi có người đăng ký.
4. Kiểm tra: menu **Table Editor** phải thấy 6 bảng trên, mỗi bảng có nhãn khoá 🔒 *RLS enabled*.
5. **Project Settings** (bánh răng) → **API** (có nơi ghi *Data API* / *API Keys*):
   - chép **Project URL** vào `VITE_SUPABASE_URL`
   - chép khoá **anon public** (hoặc *publishable*) vào `VITE_SUPABASE_ANON_KEY`
6. **Authentication** → **Sign In / Providers** → **Email**: bật **Enable Email provider** và **Confirm email** (mặc định đã bật). Mật khẩu tối thiểu nên đặt 8.
7. **Authentication** → **URL Configuration**:
   - **Site URL**: `http://localhost:5173` (sau khi deploy đổi thành tên miền Vercel, xem mục 6).
   - **Redirect URLs** → *Add URL*: `http://localhost:5173/**`
8. Tắt `npm run dev` rồi chạy lại để app đọc `.env.local`. Vào **Đăng ký** để tạo tài khoản, mở email xác nhận, rồi đăng nhập.

**Lưu ý email:** máy chủ email có sẵn của Supabase chỉ gửi được vài email mỗi giờ (đủ để tự dùng và test). Nếu nhiều người dùng, vào **Authentication → Emails → SMTP Settings** để nối dịch vụ gửi email riêng (ví dụ Resend, Brevo). Có thể dịch nội dung email sang tiếng Việt ở **Authentication → Emails → Templates**.

### 3.2. (Tuỳ chọn) Đăng nhập bằng Google

1. Vào **https://console.cloud.google.com** → tạo project mới (ví dụ `umi`).
2. **APIs & Services → OAuth consent screen**: chọn *External*, điền tên app “Umi”, email hỗ trợ, rồi lưu.
3. **APIs & Services → Credentials → Create credentials → OAuth client ID**:
   - Application type: **Web application**
   - **Authorized redirect URIs**: `https://<mã-project>.supabase.co/auth/v1/callback`
     (Supabase hiện sẵn địa chỉ này ở **Authentication → Sign In / Providers → Google → Callback URL**)
4. Chép **Client ID** và **Client secret** → dán vào Supabase **Authentication → Sign In / Providers → Google** → bật **Enable** → **Save**.
5. Trong `.env.local` (và trên Vercel) đặt `VITE_ENABLE_GOOGLE=true`, chạy lại app: nút **Đăng nhập bằng Google** sẽ hiện.

## 4. Đồng bộ dữ liệu hoạt động thế nào

- Các component chỉ gọi `progressStore` (`src/lib/progressStore.ts`). Bên dưới có 2 cách lưu:
  - `LocalStore`: khách, lưu `localStorage` (khoá `n2-progress`, có version + migration).
  - `SupabaseStore` (`src/lib/sync.ts`): đã đăng nhập. Giao diện cập nhật ngay, bản sao lưu trên máy, các thay đổi được gom và gửi lên Supabase sau ~2,5 giây. Mất mạng thì giữ trong hàng đợi (cũng lưu trên máy) và tự gửi lại khi có mạng.
- **Lần đầu đăng nhập**, nếu máy có tiến độ khách, Umi hỏi “Chuyển tiến độ trên máy này vào tài khoản?”. Đồng ý thì gộp: mỗi từ lấy hộp Leitner cao hơn, cộng dồn số lần đúng/sai, hợp các bài đã xong (`src/lib/merge.ts`).
- Đặt lại tiến độ (Cài đặt / Tài khoản, hỏi xác nhận 2 lần) xoá cả dữ liệu trên Supabase.

## 5. Thêm bài từ vựng mới

Quy tắc: **mỗi bài 80–100 từ**, giữ đúng thứ tự sách, cắt bài ở chỗ chuyển nhóm nghĩa / loại từ nếu được. Bài 1 (số 11–79) và bài 2 (số 80–160) giữ nguyên để không hỏng tiến độ đã lưu. Id bài từ vựng phải < 101 (101+ là bài ngữ pháp). `npm run check-data` báo lỗi nếu bài mới không đủ 80–100 từ.

1. Chuẩn bị file CSV / TSV / văn bản gồm các cột **số thứ tự, từ, cách đọc** (có thể thêm cột loại từ, nhóm nghĩa):
   ```
   no,word,reading
   161,貯金,ちょきん
   162,節約,せつやく
   ```
2. Chạy:
   ```bash
   npm run import-words -- duong-dan/file.csv          # phần dư < 80 từ được giữ chờ lần sau
   npm run import-words -- duong-dan/file.csv --final  # biến phần dư thành một bài ngắn
   ```
   Script bỏ từ đã có (so theo từ + cách đọc) và **in danh sách từ trùng**, chia thành bài 80–100 từ, ghi bản nháp vào `data-import/` (`lesson-XX.json`, `lessons-new.json`, `pending.csv`).
3. Điền Hán Việt, loại từ, nhóm nghĩa, nghĩa VI/EN/中 và **câu ví dụ tự viết** kèm bản dịch. **Không chép câu ví dụ, lời giải thích hay bản dịch từ sách hoặc file PDF.** Đặt tên bài theo chủ đề.
4. Chuyển `data-import/lesson-XX.json` vào `src/data/vocab/`, thêm nội dung `lessons-new.json` vào `src/data/lessons.json`, cập nhật `src/data/confusables.json` nếu có cặp dễ nhầm mới.
5. `npm run check-data && npm test`, rồi commit và push. Vercel tự cập nhật.

Cấu trúc dữ liệu:

- `src/data/lessons.json`: danh sách bài (`kind`: `vocab` | `grammar`).
- `src/data/vocab/lesson-XX.json`: từ vựng.
- `src/data/grammar/lesson-1XX.json`: mẫu ngữ pháp (bài 101–109 = Unit 01–09). Câu ví dụ tự biên soạn.
- `src/data/listening.json`: các link YouTube có sẵn cho trang Luyện nghe, gồm `hoi-thoai` (hội thoại), `jlpt` (đề nghe JLPT) và `nhac` (nhạc giải trí). Mỗi mục là `{ "url": "https://youtu.be/…", "title": "…" }`. Link người học tự thêm trên trang thì chỉ lưu trên máy của họ.
- `src/data/kanji.json`: 455 chữ Kanji N2 (18 chương, 161 bài). Mỗi chữ có các trường `char`, `chapter`, `lesson`, `hanViet`, `on`, `kun`, `meaning`, `words`. File này được tải riêng khi mở trang `/kanji`. `npm run check-data` cũng kiểm tra file này.
- `src/data/confusables.json`: cặp từ dễ nhầm (không làm đáp án nhiễu của nhau ở dạng Tình huống).

## 6. Đưa lên mạng (Vercel)

1. Đẩy code lên GitHub (repo riêng tư hoặc công khai đều được).
2. Vào **https://vercel.com** → đăng nhập bằng GitHub → **Add New… → Project** → chọn repo → **Import**.
3. Vercel tự nhận Vite. Mở mục **Environment Variables**, thêm:
   - `VITE_SUPABASE_URL` = (như `.env.local`)
   - `VITE_SUPABASE_ANON_KEY` = (như `.env.local`)
   - `VITE_ENABLE_GOOGLE` = `true` (nếu đã bật Google)
4. Bấm **Deploy**. Xong sẽ có địa chỉ dạng `https://umi-xxxx.vercel.app`.
5. **Quay lại Supabase → Authentication → URL Configuration**:
   - **Site URL**: đổi thành `https://umi-xxxx.vercel.app`
   - **Redirect URLs**: thêm `https://umi-xxxx.vercel.app/**` (giữ cả `http://localhost:5173/**` để chạy trên máy)
   Thiếu bước này thì link xác nhận email / đặt lại mật khẩu sẽ quay về sai địa chỉ.
6. Mỗi lần `git push`, Vercel tự build lại. File `vercel.json` đã cấu hình để mở thẳng đường dẫn con (ví dụ `/tu-vung/w0012`) không bị lỗi 404.

## 7. Kiểm thử

- `npm test`: chia bài 80–100 từ, gộp tiến độ khi đăng nhập lần đầu, Leitner, chọn đáp án nhiễu, thi thử, migration dữ liệu, tìm kiếm romaji.
- `npm run e2e`: chạy trên khổ máy tính (1280 px) và điện thoại (360 px):
  - khách: học flashcard → tích “Đã xong” → tải lại vẫn còn; menu, nút Back, trang 404; thi thử → lịch sử.
  - tài khoản (cần `.env.local` có Supabase + `E2E_EMAIL` / `E2E_PASSWORD` của một tài khoản test đã xác nhận): đăng nhập → học → tích Đã xong → đăng xuất → xoá dữ liệu máy → đăng nhập lại → tiến độ vẫn còn. Đặt thêm `E2E_SIGNUP_EMAIL` để thử form đăng ký.
