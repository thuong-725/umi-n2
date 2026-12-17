# Umi · Học tiếng Nhật N2

Website học từ vựng, ngữ pháp, Kanji JLPT N2 theo bài, kèm trang luyện nghe YouTube. Mọi bài tập đều bấm chọn, giao diện tiếng Việt, chạy tốt trên điện thoại và máy tính, cài được như app (PWA) và học được khi mất mạng.

Không cần đăng nhập: tiến độ lưu ngay trên trình duyệt của máy đang dùng (localStorage). Muốn chuyển sang máy khác thì dùng **Cài đặt → Xuất dữ liệu (JSON)** để giữ một bản.

Vite + React + TypeScript + React Router, Vitest, Playwright. Không có backend.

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

## 2. Tiến độ được lưu thế nào

- Các component chỉ gọi `progressStore` (`src/lib/progressStore.ts`), lưu vào `localStorage` (khoá `n2-progress`, có version + migration để bản mới vẫn đọc được dữ liệu cũ).
- Danh sách link nghe tự thêm lưu ở khoá `umi-listen-v1`; vị trí đĩa nhạc ở `umi-disc-pos-v2`.
- Dữ liệu chỉ nằm trên trình duyệt đó: xoá dữ liệu trình duyệt hoặc dùng chế độ ẩn danh thì sẽ mất. Cập nhật / deploy bản mới **không** làm mất tiến độ.

## 3. Thêm bài từ vựng mới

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

## 4. Đưa lên mạng (Vercel)

1. Đẩy code lên GitHub.
2. Vào **https://vercel.com** → **Add New… → Project** → chọn repo → **Import**. Vercel tự nhận Vite, không cần biến môi trường nào.
3. Bấm **Deploy**. Mỗi lần `git push` lên nhánh `main`, Vercel tự build lại.
4. File `vercel.json` đã cấu hình để mở thẳng đường dẫn con (ví dụ `/tu-vung/w0012`) không bị lỗi 404.

## 5. Kiểm thử

- `npm test`: chia bài 80–100 từ, Leitner, chọn đáp án nhiễu, thi thử, migration dữ liệu, tìm kiếm romaji, tìm Kanji, chuyên đề, đọc link YouTube.
- `npm run e2e`: chạy trên khổ máy tính (1280 px) và điện thoại (360 px): học flashcard → tích “Đã xong” → tải lại vẫn còn; menu, nút Back, trang 404; Kanji; Chuyên đề; Luyện nghe + đĩa nhạc; thi thử → lịch sử.
