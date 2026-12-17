# Prompt cho Claude Code: Nâng cấp app thành website "Umi"

> Cách dùng: đặt file này vào thư mục `project-N2`, rồi nói với Claude Code: **"Đọc PROMPT-umi-v2.md, xem code hiện tại trước, lập kế hoạch rồi làm theo từng giai đoạn. Xong mỗi giai đoạn thì dừng lại báo tôi."**

---

## 0. Việc cần làm trước tiên

1. Đọc toàn bộ code hiện có trong dự án: cấu trúc thư mục, router (nếu có), dữ liệu trong `src/data`, cách lưu `localStorage`, và các tính năng đã làm theo `PROMPT.md` cũ.
2. Viết cho tôi một bản tóm tắt ngắn: hiện đang có gì, còn thiếu gì so với yêu cầu dưới đây, và dự định sửa những file nào.
3. **Không làm mất** tính năng nào đang chạy: Flashcard, Ghép cặp, Đúng hay sai, 4 dạng ôn tập, chế độ Trộn, Nghe, nghĩa VI/EN/中, ôn lặp lại ngắt quãng, giao diện mùa xuân có hoa anh đào rơi.

## 1. Website có thương hiệu "Umi"

- Tên trang là **Umi**. Logo gồm chữ "Umi" font Zen Maru Gothic màu hồng, một bông hoa anh đào nhỏ vẽ bằng SVG, và dòng phụ nhỏ "Học tiếng Nhật N2". Tiêu đề tab trình duyệt có dạng `Umi · <tên trang>`. Có favicon hình hoa anh đào.
- **Thanh menu cố định trên cùng**, kiểu các website thông thường:
  - Bên trái: logo Umi (bấm vào thì về trang chủ).
  - Ở giữa: các mục **Trang chủ · Học bài · Từ vựng · Ngữ pháp · Từ cần ôn · Luyện tập**. Mục đang mở được tô màu.
  - Bên phải: nút Đăng nhập hoặc Đăng ký. Nếu đã đăng nhập thì hiện ảnh đại diện kèm menu (Tài khoản, Cài đặt, Đăng xuất).
  - Trên điện thoại: menu chính chuyển thành **thanh tab dưới đáy màn hình** gồm 5 mục có icon. Các mục còn lại nằm trong menu tài khoản.
- Có chân trang (footer) đơn giản.
- Mỗi mục là **một trang riêng có đường dẫn riêng**, dùng React Router: bấm nút Back của trình duyệt phải hoạt động và chia sẻ link được.

## 2. Các trang (làm đầy đủ chi tiết)

### `/` Trang chủ
- Lời chào "Chào Umi 🌸", hoặc tên người dùng nếu đã đăng nhập.
- Thẻ **Hôm nay cần ôn: N từ** kèm nút "Ôn ngay".
- Thẻ **Tiếp tục học**: bài đang học gần nhất kèm thanh tiến độ.
- Thống kê nhanh: tổng số từ đã thuộc trên tổng số từ, số bài đã xong trên tổng số bài, chuỗi ngày học liên tiếp, biểu đồ cột số từ đã ôn trong 7 ngày gần nhất.
- Lối tắt tới các mục lớn.

### `/hoc-bai` Học bài (danh sách bài)
- Liệt kê **mọi bài**, cả từ vựng lẫn ngữ pháp, có tab lọc: Tất cả / Đang học / Đã xong / Từ vựng / Ngữ pháp.
- Mỗi bài hiện: số bài, tên bài, số từ, thanh tiến độ, và **ô tích ✓ "Đã xong"** để bấm đánh dấu hoặc bỏ đánh dấu. Bài đã xong có dấu tích xanh và nhãn "Đã xong".
- Bấm vào một bài thì mở trang chi tiết của bài đó.

### `/hoc-bai/:id` Chi tiết bài
- **Bảng từ của bài:** số thứ tự, từ, cách đọc, Hán Việt, nghĩa (theo ngôn ngữ đang chọn), nút 🔊. Có ô tìm kiếm trong bài.
- Các nút hoạt động học: **Flashcard · Ghép cặp · Đúng hay sai · Ôn tập** (ôn tập hiện khi bài đã xong; nếu bài chưa xong thì vẫn bấm được nhưng hiện ghi chú "Nên học xong trước").
- Nút lớn **"✓ Tôi học xong bài này"**, đồng bộ với ô tích ở danh sách bài.
- Nút chuyển sang bài trước và bài sau.

### `/tu-vung` Từ vựng (tra cứu)
- Tìm kiếm trên toàn bộ từ, theo kanji, kana, romaji, nghĩa VI, EN hoặc 中.
- Bộ lọc: theo bài, theo trạng thái (Chưa học / Đang nhớ / Đã thuộc / Hay sai), theo loại từ.
- Bấm vào một từ thì mở **trang chi tiết từ** `/tu-vung/:id`: đầy đủ thông tin, 3 nghĩa, câu ví dụ có 🔊, các từ dễ nhầm, lịch sử đúng/sai của người dùng với từ này, và hộp Leitner hiện tại.

### `/ngu-phap` Ngữ pháp
- Danh sách mẫu ngữ pháp theo bài, có tìm kiếm.
- Trang chi tiết `/ngu-phap/:id`: mẫu câu, cách nối, nghĩa VI/EN/中, sắc thái, câu ví dụ có 🔊, các mẫu dễ nhầm.
- Hiện chưa có dữ liệu thật. Hãy làm đủ khung và dùng 3 mẫu ngữ pháp mẫu để test.

### `/can-on` Từ cần ôn
- Ba nhóm: **Đến hạn hôm nay** (theo Leitner), **Hay sai** (điểm yếu lớn hơn 0), **Chưa thuộc** (thuộc các bài đã xong).
- Mỗi nhóm có danh sách từ và nút "Ôn nhóm này". Có thể chọn chỉ ôn một vài từ bằng ô tích.

### `/luyen-tap` Luyện tập
- Chọn phạm vi: tích chọn nhiều bài, hoặc chọn "Tất cả bài đã xong".
- Chọn dạng bài: Chọn nghĩa / Chọn cách đọc / Chọn Kanji / Tình huống / Nghe chọn từ / Nghe chọn nghĩa / Ngữ pháp / Trộn.
- Chọn số câu.
- Thêm chế độ **Thi thử**: 30 câu trộn, có đồng hồ đếm ngược, không hiện đáp án cho tới khi nộp bài. Cuối bài chấm điểm theo từng dạng và lưu vào lịch sử.
- Có trang **Lịch sử luyện tập**: ngày làm, dạng bài, điểm. Bấm vào một lần làm thì xem lại các câu sai.

### `/tai-khoan` Tài khoản và Cài đặt
- Đổi tên hiển thị, đổi ảnh đại diện (chọn từ vài ảnh có sẵn), đổi mật khẩu.
- Cài đặt: ngôn ngữ nghĩa chính (VI/EN/中), tốc độ đọc, tự đọc bật hoặc tắt, giao diện sáng/tối/theo máy.
- Xuất dữ liệu học ra file JSON. Đặt lại tiến độ (phải hỏi xác nhận 2 lần).

## 3. Chia lại bài từ vựng: mỗi bài 80–100 từ

- Đổi quy tắc chia bài: **mỗi bài từ 80 đến 100 từ**, giữ đúng thứ tự từ trong sách, cắt bài ở chỗ chuyển nhóm nghĩa hoặc loại từ nếu được.
- Hai bài đang có (số 11–79 và 80–160) thì giữ nguyên số và tên bài, để không làm hỏng tiến độ đã lưu.
- **Nguồn từ cho các bài tiếp theo:** tôi sẽ gửi danh sách từ theo từng phần tôi đang học, dạng file văn bản hoặc CSV gồm số thứ tự, từ, cách đọc. Mỗi lần nhận danh sách, hãy:
  1. Bỏ các từ đã có (so khớp theo `word` và `reading`), rồi báo lại những từ bị trùng.
  2. Chia thành bài 80–100 từ và đặt tên bài theo chủ đề.
  3. Tự điền Hán Việt, nhóm nghĩa, nghĩa VI/EN/中, và tự viết câu ví dụ mới kèm bản dịch. **Không chép câu ví dụ, lời giải thích hay bản dịch từ sách hoặc từ file PDF.**
  4. Chạy `npm run check-data`, rồi commit.
- Viết script `npm run import-words -- <file.csv>` để làm các bước 1–2 tự động. Các bước 3–4 bạn (Claude Code) làm tiếp sau khi script chạy xong.

## 4. Đăng ký, đăng nhập và lưu dữ liệu người dùng

### Công nghệ: **Supabase** (Auth + Postgres, gói miễn phí, chạy tốt với Vercel)
- Dùng `@supabase/supabase-js` ở frontend. Không cần tự viết backend.
- Biến môi trường: `VITE_SUPABASE_URL` và `VITE_SUPABASE_ANON_KEY`, đặt trong `.env.local` (thêm file này vào `.gitignore`) và trong cài đặt Environment Variables trên Vercel. **Tuyệt đối không** đưa `service_role key` vào code frontend hay commit lên GitHub.
- Hướng dẫn tôi **từng bước** cách tạo project Supabase, lấy URL và anon key, chạy file SQL migration, và bật xác nhận email. Phần nào cần tôi bấm trên web thì ghi rõ.

### Trang
- `/dang-ky`: email, tên hiển thị, mật khẩu (tối thiểu 8 ký tự), nhập lại mật khẩu. Báo lỗi bằng tiếng Việt, dễ hiểu.
- `/dang-nhap`: email và mật khẩu, có link "Quên mật khẩu". Có thêm nút **Đăng nhập bằng Google** nếu cấu hình được, và viết hướng dẫn bật Google trong Supabase.
- `/quen-mat-khau` và `/dat-lai-mat-khau`: gửi email đặt lại mật khẩu, rồi cho người dùng đặt mật khẩu mới.
- Trang Tài khoản và Từ cần ôn yêu cầu đăng nhập. Nếu chưa đăng nhập thì chuyển sang trang Đăng nhập, đăng nhập xong thì quay lại đúng trang đang xem.

### Chế độ khách
- Không đăng nhập vẫn học được, khi đó tiến độ lưu trong `localStorage` như hiện nay. Hiện một dải nhắc nhỏ: "Đăng nhập để lưu tiến độ trên mọi thiết bị."
- **Lần đầu đăng nhập**, nếu trong `localStorage` có tiến độ cũ thì hỏi: "Chuyển tiến độ trên máy này vào tài khoản?". Đồng ý thì gộp vào: với mỗi từ, lấy hộp Leitner cao hơn và cộng dồn số lần đúng/sai.

### Bảng dữ liệu (viết thành file migration SQL `supabase/migrations/001_init.sql`)
- `profiles` (id = auth.users.id, display_name, avatar, created_at)
- `user_settings` (user_id, meaning_lang, tts_rate, auto_speak, theme)
- `lesson_progress` (user_id, lesson_id, done boolean, done_at, updated_at), khóa chính là (user_id, lesson_id)
- `word_progress` (user_id, word_id, known, leitner_box, due_date, correct_count, wrong_count, weak_score, last_seen), khóa chính là (user_id, word_id)
- `practice_sessions` (id, user_id, mode, lesson_ids, total, correct, started_at, finished_at, wrong_word_ids)
- `study_days` (user_id, day, reviewed_count), dùng để tính chuỗi ngày học và biểu đồ 7 ngày
- **Bật Row Level Security cho tất cả các bảng.** Mỗi người chỉ đọc và ghi được dữ liệu của chính mình (`user_id = auth.uid()`).
- Viết trigger tự tạo `profiles` và `user_settings` khi có người đăng ký mới.

### Đồng bộ
- Viết một lớp `progressStore` dùng chung với 2 cách lưu: `LocalStore` (khách) và `SupabaseStore` (đã đăng nhập). Các component chỉ gọi `progressStore`, không gọi Supabase trực tiếp.
- Khi chấm đúng/sai thì cập nhật giao diện ngay, gom các thay đổi và ghi lên Supabase sau mỗi 2–3 giây. Nếu mất mạng thì giữ lại trong hàng đợi và gửi lại khi có mạng.

## 5. Giao diện

- Giữ phong cách hiện tại: nền trắng trong, màu chính hồng `#e2588a`, thẻ kính mờ, nút nổi khối, **hoa anh đào rơi nhẹ bằng CSS như bản đầu**. Có chế độ tối.
- Các trang mới dùng chung một bộ component: `PageHeader`, `Card`, `Button`, `Chip`, `ProgressBar`, `WordRow`, `EmptyState`, `Modal`, `Toast`.
- Trang nào cũng có trạng thái đang tải (skeleton), trạng thái trống (ví dụ "Chưa có từ nào cần ôn 🎉") và trạng thái lỗi.
- Chạy tốt ở độ rộng 360px và 1280px. Vùng bấm tối thiểu 44px.

## 6. Kiểm thử và hoàn thiện

- Unit test (Vitest): chia bài 80–100 từ, gộp tiến độ khi đăng nhập lần đầu, logic Leitner, chọn đáp án nhiễu.
- Test luồng chính bằng Playwright: đăng ký, học flashcard, tích "Đã xong", đăng xuất rồi đăng nhập lại và kiểm tra tiến độ vẫn còn.
- Cập nhật `README.md`: cách chạy local, cách cài Supabase, các biến môi trường, cách thêm bài mới, cách deploy lên Vercel.

## 7. Thứ tự làm

1. Đọc code hiện tại, viết bản tóm tắt và kế hoạch (dừng lại cho tôi xem).
2. Router, layout (header, menu, tab bar điện thoại, footer), trang chủ.
3. Trang Học bài, Chi tiết bài, ô tích Đã xong.
4. Trang Từ vựng và Chi tiết từ, trang Ngữ pháp (khung).
5. Trang Từ cần ôn, trang Luyện tập (gồm Thi thử và Lịch sử).
6. Supabase: migration, đăng ký, đăng nhập, quên mật khẩu, `progressStore`, gộp dữ liệu khách.
7. Trang Tài khoản và Cài đặt.
8. Script `import-words` và quy tắc chia bài 80–100 từ.
9. Test, README, deploy lên Vercel (nhớ thêm biến môi trường và thêm domain Vercel vào Redirect URLs của Supabase).
