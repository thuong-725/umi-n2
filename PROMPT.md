# Prompt cho Claude Code: App học từ vựng & ngữ pháp JLPT N2

> Cách dùng: đặt cả thư mục này (PROMPT.md, seed-vocab.json, reference-prototype.html) vào thư mục dự án mới trong VS Code, rồi nói với Claude Code: **"Đọc PROMPT.md và làm theo từng giai đoạn."**

---

## 1. Bối cảnh

Tôi là người Việt, đang học tiếng Nhật trình độ N3 và ôn thi lên N2. Tôi muốn có một web app học từ vựng và ngữ pháp **theo bài**. Mọi bài tập đều làm bằng **bấm chọn**, không phải gõ đáp án. Giao diện dùng tiếng Việt.

Tôi đã có một bản mẫu chạy được bằng một file HTML: `reference-prototype.html`. Hãy mở file này ra xem trước để hiểu luồng màn hình, các dạng bài và phong cách giao diện. App mới cần giữ **toàn bộ** tính năng của bản mẫu, viết lại cho gọn gàng và dễ mở rộng, rồi thêm các tính năng mới ở mục 5.

Dữ liệu từ vựng của 2 bài đã học nằm trong `seed-vocab.json` (150 từ, số 11–160). Trong file này, ô nghĩa tiếng Anh và tiếng Trung đang để trống, bạn sẽ điền vào (xem mục 3).

## 2. Công nghệ

- Vite + React + TypeScript. Style bằng CSS Modules hoặc CSS thường, **không** dùng UI kit nặng.
- Không cần backend. Dữ liệu là các file JSON trong `src/data/`. Tiến độ học lưu trong `localStorage`, nhớ bọc bằng try/catch.
- Deploy lên **Vercel** thông qua GitHub: mỗi lần push lên nhánh `main` thì tự deploy.
- Chạy tốt trên điện thoại (khung hẹp 360px) và máy tính. Có thể thêm PWA (manifest và service worker) để cài lên màn hình chính và học offline, nhưng chỉ làm ở giai đoạn cuối.

## 3. Cấu trúc dữ liệu

### 3.1 Từ vựng (`src/data/vocab/lesson-XX.json`)
```ts
type Word = {
  id: string;            // "w0011"
  lesson: number;        // số bài
  no: number;            // số thứ tự toàn cục
  word: string;          // 寿命 (từ không có kanji thì giống reading)
  reading: string;       // じゅみょう
  hanViet: string|null;  // THỌ MỆNH
  pos?: string;          // danh từ / động từ / tính từ / phó từ… (nếu biết)
  group: string;         // nhóm nghĩa, dùng để chọn đáp án nhiễu
  meaning: { vi: string; en: string; zh: string };
  example: {
    ja: string;          // câu đầy đủ
    blank: string;       // câu có "＿＿" thay cho từ, dùng cho dạng Tình huống
    vi: string; en: string; zh: string;
  };
};
type Lesson = { id: number; title: string; range: [number, number]; defaultDone: boolean; kind: "vocab"|"grammar" };
```
- `confusables`: danh sách các cặp từ dễ nhầm. Hai từ trong cùng một cặp **không** được xuất hiện chung làm đáp án nhiễu trong dạng Tình huống, để mỗi câu chỉ có đúng một đáp án hợp lý.
- **Việc cần làm ngay:** tách `seed-vocab.json` thành `lesson-01.json` và `lesson-02.json`. Điền `meaning.en`, `meaning.zh` (tiếng Trung giản thể) và `example.en`, `example.zh` cho cả 150 từ. Nghĩa phải ngắn gọn, đúng sắc thái của từ tiếng Nhật. Riêng tiếng Trung, chú ý những từ Hán viết giống nhau nhưng nghĩa khác nhau (ví dụ 勉強, 手紙): ghi đúng nghĩa tiếng Nhật, không lấy nghĩa chữ Hán. Sau khi điền xong, liệt kê cho tôi khoảng 10 từ bạn thấy không chắc để tôi kiểm tra lại.

### 3.2 Ngữ pháp (`src/data/grammar/lesson-XX.json`)
```ts
type GrammarPoint = {
  id: string;            // "g001"
  lesson: number;
  pattern: string;       // 〜にもかかわらず
  connection: string;    // N / V普通形 + にもかかわらず
  meaning: { vi: string; en: string; zh: string };
  nuance?: string;       // ghi chú sắc thái, cách dùng (tiếng Việt)
  similar?: string[];    // id các mẫu dễ nhầm
  examples: { ja: string; blank: string; vi: string; en: string; zh: string }[]; // 2–3 câu
};
```

## 4. Các tính năng đã có trong bản mẫu (phải giữ nguyên)

**Trang chủ: danh sách bài**, chia 2 mục **Đang học** và **Đã học**.
- Thẻ của bài đang học có thanh tiến độ ("Đã thuộc x/y thẻ"), các nút Flashcard, Ghép cặp, Đúng hay sai, và nút **"✓ Tôi học xong bài này"**. Bấm nút này thì bài chuyển sang mục Đã học.
- Thẻ của bài đã học có nút **Ôn tập** (nút chính) cùng các trò chơi. Có nút "Đưa về Đang học" phòng khi bấm nhầm.
- Khi có từ 2 bài đã học trở lên, hiện thêm nút "Ôn tất cả bài đã học".
- Mỗi bài được chia thành các nhóm khoảng 15 từ (ví dụ 80–96, 97–113…) để luyện từng phần. Có thêm lựa chọn "Tất cả", "Chưa thuộc" và "Từ hay sai".

**Học từ mới**
1. **Flashcard:** thẻ lật 3D khi chạm hoặc bấm Space. Mặt sau có kanji, cách đọc, âm Hán Việt, nghĩa, câu ví dụ (từ đang học được tô màu) và bản dịch. Có hai nút "Chưa nhớ" (phím 1) và "Nhớ rồi" (phím 2). Thẻ "Chưa nhớ" quay lại sau 3 thẻ. Có tùy chọn đổi mặt trước giữa Tiếng Nhật và nghĩa.
2. **Ghép cặp:** mỗi ván 6 từ, nối từ với nghĩa. Có tính giờ và đếm số lần sai. Ghép sai thì thẻ rung lên.
3. **Đúng hay sai?:** mỗi lượt 20 câu, mỗi câu 6 giây có thanh thời gian. Trả lời đúng liên tiếp thì được thêm điểm theo chuỗi. Phím ← hoặc 1 là Sai, phím → hoặc 2 là Đúng. Cuối lượt hiện danh sách từ đã sai.

**Ôn tập trắc nghiệm (dành cho bài đã học):** 4 dạng bài, mỗi câu 4 đáp án, chọn bằng phím 1–4, sang câu tiếp bằng Enter.
1. Chọn nghĩa (nhìn kanji)
2. Chọn cách đọc (bỏ qua các từ không có kanji)
3. Chọn Kanji (nhìn nghĩa và cách đọc)
4. Tình huống ngắn: điền từ vào câu có chỗ trống. Có nút "Xem bản dịch gợi ý".

Ngoài ra có chế độ "Trộn cả 4 dạng". Đáp án nhiễu ưu tiên lấy từ cùng `group` với từ đang hỏi. Trả lời sai thì từ đó được đưa lại vào hàng đợi sau khoảng 3 câu. Sau mỗi câu hiện lời giải gồm thông tin đầy đủ của từ và câu ví dụ. Màn hình kết quả có điểm %, danh sách từ sai và nút "Ôn riêng từ sai".

**Từ hay sai:** mỗi lần chọn sai thì cộng 1 điểm "yếu" cho từ đó, mỗi lần chọn đúng thì trừ 1.

## 5. Tính năng mới

### 5.1 Nghe (bắt buộc)
- Dùng **Web Speech API** (`speechSynthesis`) với giọng `ja-JP`. Ưu tiên giọng chất lượng cao nếu có (Kyoko, Otoya, Google 日本語…). Nếu máy không có giọng tiếng Nhật thì hiện thông báo nhỏ và ẩn các nút nghe.
- Có nút 🔊 ở: mặt trước và mặt sau flashcard (đọc từ), câu ví dụ, màn hình lời giải, câu hỏi trong dạng Tình huống.
- Cài đặt: tốc độ đọc (0.7 / 0.85 / 1.0), bật hoặc tắt **tự đọc** khi lật thẻ hay khi sang câu mới.
- **Hai dạng bài nghe mới**, thêm vào phần Ôn tập và chế độ Trộn:
  - **Nghe chọn từ:** chỉ phát âm thanh của từ, chọn từ đúng trong 4 từ (hiện kanji kèm cách đọc).
  - **Nghe chọn nghĩa:** phát âm thanh của từ, chọn nghĩa đúng.
  - Ở cả hai dạng có nút "Nghe lại" và nút "Nghe chậm".
- Trên iOS, âm thanh chỉ phát được sau khi người dùng chạm vào màn hình. Hãy xử lý chuyện này (lần chạm đầu tiên thì "mở khóa" âm thanh).

### 5.2 Nghĩa đa ngôn ngữ
- Trong cài đặt có mục chọn **ngôn ngữ nghĩa chính**: Tiếng Việt (mặc định), English hoặc 中文. Mục này quyết định ngôn ngữ của đáp án trong các bài tập.
- Ở thẻ lời giải và mặt sau flashcard thì hiện **cả 3 nghĩa** (VI / EN / 中) và có thể thu gọn.

### 5.3 Ôn lặp lại ngắt quãng để nhớ lâu
- Áp dụng phương pháp Leitner cho mỗi từ, gồm 5 hộp với khoảng cách ôn 1, 2, 4, 7, 15 ngày. Trả lời đúng thì từ lên một hộp, sai thì về hộp 1. Dữ liệu lấy từ mọi hoạt động: flashcard, các trò chơi và ôn tập.
- Trang chủ có thẻ **"Hôm nay cần ôn: N từ"**, bấm vào là vào bài ôn gồm các từ đến hạn.
- Có chuỗi ngày học liên tiếp (streak) và biểu đồ nhỏ số từ đã ôn trong 7 ngày gần nhất.

### 5.4 Học ngữ pháp
Dùng chung danh sách bài. Bài ngữ pháp có nhãn "Ngữ pháp" và cũng có luồng Đang học → Học xong → Đã học. Tất cả đều làm bằng bấm chọn:
- **Thẻ mẫu ngữ pháp:** mẫu câu, cách nối, nghĩa VI/EN/中, sắc thái, câu ví dụ có 🔊.
- **Chọn mẫu đúng điền vào câu**, đáp án nhiễu ưu tiên lấy từ `similar`.
- **Ghép mẫu ngữ pháp với nghĩa.**
- **Sắp xếp câu kiểu ★ giống đề JLPT:** cho 4 mảnh câu, bấm lần lượt theo đúng thứ tự (bấm, không kéo thả), rồi hỏi mảnh nào nằm ở vị trí ★.

### 5.5 Thêm bài mới (quy trình dành cho Claude Code, không phải tính năng trong app)
Khi tôi gửi danh sách từ của một bài mới (gõ tay hoặc ảnh chụp phần tôi đang học), hãy:
1. Lấy ra từ và cách đọc. **Bỏ những từ đã có** ở các bài trước (so khớp theo `word` và `reading`), rồi báo cho tôi các từ bị trùng.
2. Nếu bài có hơn khoảng 80 từ thì chia thành nhiều bài nhỏ khoảng 50–80 từ, gom theo nhóm nghĩa hoặc loại từ.
3. Tự điền `hanViet`, `group`, `meaning` (VI/EN/ZH) và **tự viết câu ví dụ mới**: câu ngắn, tự nhiên, trình độ N3–N2, kèm bản dịch VI/EN/ZH. **Không chép câu ví dụ, lời giải thích hay bản dịch từ sách.**
4. Cập nhật `confusables` cho các cặp từ dễ nhầm trong bài mới.
5. Chạy lệnh kiểm tra dữ liệu (mục 7), rồi commit và push để Vercel tự deploy.

## 6. Giao diện

- Chủ đề **mùa xuân**: nền trắng trong, chỉ có vài vệt hồng hoặc tím rất nhạt ở góc. Màu chính là hồng `#e2588a`, màu báo đúng là xanh ngọc `#2f9a7a`. Font **Zen Maru Gothic** cho tiêu đề và **Noto Sans JP** cho nội dung.
- **Hoa anh đào rơi nhẹ** làm bằng CSS: khoảng 18 cánh nhỏ, mỗi cánh xoay chậm và đung đưa qua lại, nằm phía sau nội dung (`pointer-events:none`). Làm giống hệt bản mẫu, **không** làm cánh hoa 3D bằng canvas.
- Thẻ dạng kính mờ (`backdrop-filter`) có viền sáng và đổ bóng nhiều lớp. Nút nổi khối: rê chuột vào thì nhô lên, bấm thì lún xuống.
- Có chế độ tối: cùng phong cách nhưng nền tím than đậm.
- Khi máy bật `prefers-reduced-motion` thì tắt hoa rơi và các chuyển động.
- Vùng bấm tối thiểu 44px, chữ tối thiểu 13px. Mọi thao tác chính đều có phím tắt trên máy tính.

## 7. Chất lượng

- Viết script `npm run check-data` để kiểm tra: không trùng `id`, không trùng `word+reading`; câu `blank` phải chứa đúng một "＿＿"; không ô nghĩa hay ô dịch nào bị trống; mọi cặp trong `confusables` đều tồn tại.
- Viết unit test (Vitest) cho: hàm chọn đáp án nhiễu (không trùng nghĩa, không lấy cặp dễ nhầm, không lấy từ chỉ có kana cho dạng chọn cách đọc hay chọn Kanji), logic đưa câu sai quay lại hàng đợi, và logic Leitner.
- Dữ liệu đã lưu trong `localStorage` phải đọc lại được giữa các phiên bản. Đặt `version` cho dữ liệu lưu và viết hàm chuyển đổi khi cấu trúc thay đổi.

## 8. Thứ tự làm việc

1. Khởi tạo dự án, tách dữ liệu seed, điền nghĩa EN/ZH, chạy `check-data`.
2. Trang chủ và luồng Đang học / Đã học.
3. Flashcard, Ghép cặp, Đúng hay sai.
4. Ôn tập trắc nghiệm 4 dạng và chế độ Trộn.
5. Chức năng nghe và 2 dạng bài nghe.
6. Ôn lặp lại ngắt quãng (Leitner), số từ cần ôn hôm nay, streak.
7. Phần ngữ pháp (khung trước, có dữ liệu mẫu 3 mẫu ngữ pháp để test, chờ tôi gửi dữ liệu thật).
8. Hướng dẫn tôi tạo repo GitHub và kết nối Vercel từng bước một, rồi deploy.
9. PWA và học offline.

Sau mỗi giai đoạn, hãy chạy app, tự kiểm tra trên khung 360px và 1280px, rồi tóm tắt ngắn những gì đã làm trước khi sang giai đoạn tiếp theo.
