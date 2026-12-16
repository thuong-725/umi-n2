# Học N2 theo bài

Web app học từ vựng và ngữ pháp JLPT N2 theo từng bài, mọi bài tập đều bấm chọn. Vite + React + TypeScript, không cần máy chủ (chạy offline được sau lần mở đầu).

## Lệnh

```bash
npm install          # lần đầu
npm run dev          # chạy thử ở http://localhost:5173
npm run check-data   # kiểm tra dữ liệu
npm test             # chạy test
npm run build        # bản để đưa lên mạng (tự chạy check-data trước)
```

## Cấu trúc dữ liệu

- `src/data/lessons.json`: danh sách bài (`kind`: `vocab` hoặc `grammar`).
- `src/data/vocab/lesson-XX.json`: từ vựng của từng bài.
- `src/data/grammar/lesson-1XX.json`: mẫu ngữ pháp (bài 101–109 = Unit 01–09).
- `src/data/confusables.json`: các cặp từ dễ nhầm (không cho làm đáp án nhiễu của nhau ở dạng Tình huống).

## Thêm bài mới

1. Thêm từ vào file `src/data/vocab/lesson-XX.json` mới (bỏ các từ đã có).
2. Thêm dòng bài vào `src/data/lessons.json` (`range` là khoảng số thứ tự từ).
3. Câu ví dụ và bản dịch phải tự viết, không chép từ sách.
4. Cập nhật `confusables.json` nếu có cặp dễ nhầm mới.
5. `npm run check-data && npm test`, rồi commit và push, Vercel sẽ tự cập nhật.
