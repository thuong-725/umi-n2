import { expect, test, type Page } from "@playwright/test";

const mobile = (page: Page) => (page.viewportSize()?.width ?? 1280) < 900;

/** Học flashcard bài 2: chấm "Nhớ rồi" 3 thẻ. */
async function studyFlashcards(page: Page) {
  await page.goto("/hoc-bai/2");
  await page.getByRole("link", { name: /Flashcard/ }).click();
  await expect(page).toHaveURL(/\/hoc-bai\/2\/flashcard$/);
  for (let i = 0; i < 3; i++) {
    await page.keyboard.press("Space");
    await page.getByRole("button", { name: "Nhớ rồi" }).click();
  }
}

test.describe("học (tiến độ lưu trên máy)", () => {
  test("học flashcard, tích Đã xong, tải lại vẫn còn tiến độ", async ({ page }) => {
    const errors: string[] = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Chào/ })).toBeVisible();
    await expect(page).toHaveTitle("Umi · Trang chủ");

    await studyFlashcards(page);
    await page.getByRole("button", { name: "← Quay lại" }).click();
    await expect(page).toHaveURL(/\/hoc-bai\/2$/);
    await expect(page.getByText("Đã thuộc 3/81 từ")).toBeVisible();

    await page.getByRole("button", { name: "✓ Tôi học xong bài này" }).click();
    await expect(page.getByText("✓ Bạn đã học xong bài này")).toBeVisible();

    await page.goto("/hoc-bai?loc=done");
    await expect(page.getByRole("checkbox", { name: "Đánh dấu bài 2 đã xong" })).toBeChecked();
    await page.reload();
    await expect(page.getByRole("checkbox", { name: "Đánh dấu bài 2 đã xong" })).toBeChecked();
    expect(errors).toEqual([]);
  });

  test("menu, nút Back của trình duyệt và trang 404", async ({ page }) => {
    await page.goto("/");
    if (mobile(page)) await page.getByRole("navigation", { name: "Menu chính" }).last().getByRole("link", { name: /Từ vựng/ }).click();
    else await page.getByRole("navigation", { name: "Menu chính" }).first().getByRole("link", { name: "Từ vựng" }).click();
    await expect(page).toHaveURL(/\/tu-vung$/);
    await page.getByRole("searchbox").fill("shusse");
    await page.getByRole("link", { name: /出世/ }).first().click();
    await expect(page).toHaveURL(/\/tu-vung\/w\d+$/);
    await page.goBack();
    await expect(page).toHaveURL(/\/tu-vung\?q=shusse$/);
    await page.goto("/khong-co-trang-nay");
    await expect(page.getByText("Không tìm thấy trang này")).toBeVisible();
  });

  test("Kanji: mở chương, xem chữ, tìm kiếm, đánh dấu đã thuộc", async ({ page }) => {
    await page.goto("/kanji");
    await expect(page.getByRole("heading", { name: "Kanji N2" })).toBeVisible();
    await page.getByRole("button", { name: /Chương 2\b/ }).click();
    await page.getByRole("link", { name: /^調 / }).click();
    await expect(page).toHaveURL(/\/kanji\/%E8%AA%BF$/);
    await expect(page.getByText("ĐIỀU", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "✓ Đánh dấu đã thuộc" }).click();
    await expect(page.getByRole("button", { name: "Bỏ đánh dấu đã thuộc" })).toBeVisible();
    await page.goto("/kanji?q=dieu");
    await expect(page.getByText(/Tìm thấy \d+ chữ/)).toBeVisible();
    await expect(page.getByRole("link", { name: /^調 / })).toBeVisible();
  });

  test("Chuyên đề Katakana: xem danh sách và luyện tập", async ({ page }) => {
    await page.goto("/chuyen-de");
    await page.getByRole("link", { name: /Từ Katakana/ }).click();
    await expect(page).toHaveURL(/\/chuyen-de\/katakana$/);
    await expect(page.getByRole("list", { name: "Katakana N2 trọng tâm" }).getByRole("listitem")).toHaveCount(80);
    await page.getByRole("button", { name: "🎯 Luyện cả bộ" }).click();
    await expect(page).toHaveURL(/\/lam-bai$/);
  });

  test("Luyện nghe: có sẵn 3 loại, thêm link, đĩa nhạc nổi theo sang trang khác, bấm tắt thì biến mất", async ({ page }) => {
    await page.goto("/luyen-nghe");
    await expect(page.getByRole("list", { name: "💬 Hội thoại" }).getByRole("listitem")).toHaveCount(9);
    await page.getByRole("tab", { name: "📝 Nghe JLPT" }).click();
    await expect(page.getByRole("list", { name: "📝 Nghe JLPT" }).getByRole("listitem")).toHaveCount(6);
    await page.getByRole("tab", { name: "🎵 Nhạc giải trí" }).click();
    await expect(page).toHaveURL(/loai=nhac/);
    await page.getByLabel("Link YouTube (video hoặc playlist)").fill("https://youtu.be/dQw4w9WgXcQ");
    await page.getByLabel("Tên hiển thị (không bắt buộc)").fill("Bài thử");
    await page.getByRole("button", { name: "＋ Thêm" }).click();
    await expect(page.getByRole("listitem").filter({ hasText: "Bài thử" })).toBeVisible();
    // thêm trùng thì báo lỗi
    await page.getByLabel("Link YouTube (video hoặc playlist)").fill("https://www.youtube.com/watch?v=dQw4w9WgXcQ");
    await page.getByRole("button", { name: "＋ Thêm" }).click();
    await expect(page.getByText("Link này đã có trong danh sách.")).toBeVisible();
    await page.getByRole("button", { name: "Phát Bài thử" }).click();
    const disc = page.getByRole("button", { name: /trình phát/ });
    await expect(disc).toBeVisible();
    // chuyển trang trong app: đĩa vẫn còn
    if (mobile(page)) await page.getByRole("navigation", { name: "Menu chính" }).last().getByRole("link", { name: /Kanji/ }).click();
    else await page.getByRole("navigation", { name: "Menu chính" }).first().getByRole("link", { name: "Kanji" }).click();
    await expect(page).toHaveURL(/\/kanji$/);
    await expect(disc).toBeVisible();
    // trang khác: bấm đĩa chỉ mở hộp điều khiển, không có video
    await disc.click();
    await expect(page.getByRole("button", { name: "Thu nhỏ thành đĩa" })).toBeVisible();
    const vb = await page.locator(".gp-video").boundingBox();
    expect(vb === null || vb.x < 0).toBe(true);
    await page.getByRole("button", { name: "Thu nhỏ thành đĩa" }).click();
    // kéo đĩa sang chỗ khác
    const before = (await disc.boundingBox())!;
    await page.mouse.move(before.x + before.width / 2, before.y + before.height / 2);
    await page.mouse.down();
    for (let i = 1; i <= 8; i++) await page.mouse.move(before.x + before.width / 2 - i * 15, before.y + before.height / 2 - i * 25);
    await page.mouse.up();
    const after = (await disc.boundingBox())!;
    expect(before.y - after.y).toBeGreaterThan(100);
    await page.getByRole("button", { name: "Tắt nhạc" }).click();
    await expect(disc).toBeHidden();
    // danh sách được lưu lại sau khi tải lại trang
    await page.goto("/luyen-nghe?loai=nhac");
    await expect(page.getByRole("listitem").filter({ hasText: "Bài thử" })).toBeVisible();
  });

  test("đã bỏ đăng nhập: link cũ đưa về trang chủ, không còn nút đăng nhập", async ({ page }) => {
    await page.goto("/dang-nhap");
    await expect(page).toHaveURL(/\/$/);
    await expect(page.getByRole("link", { name: "Đăng nhập" })).toHaveCount(0);
    if (mobile(page)) {
      // điện thoại: các mục phụ nằm trong bảng "Thêm" ở thanh dưới
      await page.getByRole("button", { name: "Thêm" }).click();
      const sheet = page.getByRole("dialog", { name: "Thêm mục" });
      await expect(sheet.getByRole("link", { name: /Cài đặt/ })).toBeVisible();
      await sheet.getByRole("link", { name: /Ngữ pháp/ }).click();
      await expect(page).toHaveURL(/\/ngu-phap$/);
      await expect(sheet).toBeHidden();
    } else {
      await page.getByRole("button", { name: "Mở menu" }).click();
      await expect(page.getByRole("menuitem", { name: /Cài đặt/ })).toBeVisible();
    }
  });

  test("chủ đề Biển cả được lưu trong localStorage, tải lại vẫn giữ", async ({ page }) => {
    await page.goto("/cai-dat");
    await page.locator(".set-row").filter({ hasText: "Hiệu ứng nền" }).getByRole("button", { name: /Biển cả/ }).click();
    await expect(page.locator("html")).toHaveAttribute("data-skin", "ocean");
    const saved = await page.evaluate(() => JSON.parse(localStorage.getItem("n2-progress") ?? "{}").settings);
    expect(saved).toMatchObject({ skin: "ocean", effect: "ocean" });
    await page.reload();
    await expect(page.locator("html")).toHaveAttribute("data-skin", "ocean");
    await page.locator(".set-row").filter({ hasText: "Chủ đề màu" }).getByRole("button", { name: /Hoa anh đào/ }).click();
    await expect(page.locator("html")).not.toHaveAttribute("data-skin", "ocean");
  });

  test("thi thử: nộp bài và xem trong lịch sử", async ({ page }) => {
    await page.goto("/luyen-tap");
    // máy mới chưa có bài nào xong: tự chọn Bài 1 làm phạm vi
    await page.getByRole("checkbox", { name: "Chọn bài 1", exact: true }).check();
    await page.getByRole("button", { name: "Bắt đầu thi thử" }).click();
    await expect(page).toHaveURL(/thi-thu/);
    await page.locator(".opts .opt").first().click();
    await page.getByRole("button", { name: "Nộp bài" }).first().click();
    await page.getByRole("dialog").getByRole("button", { name: "Nộp bài" }).click();
    await expect(page).toHaveURL(/\/luyen-tap\/lich-su\//);
    await expect(page.getByRole("heading", { name: "Điểm theo dạng" })).toBeVisible();
    await page.goto("/luyen-tap/lich-su");
    await expect(page.getByText("📝 Thi thử")).toBeVisible();
  });
});
