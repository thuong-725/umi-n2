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

test.describe("khách (chưa đăng nhập)", () => {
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

  test("thi thử: nộp bài và xem trong lịch sử", async ({ page }) => {
    await page.goto("/luyen-tap");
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

/* ------- cần Supabase + tài khoản test (điền trong .env.local) ------- */
const email = process.env.E2E_EMAIL;
const password = process.env.E2E_PASSWORD;
const configured = !!process.env.VITE_SUPABASE_URL && !!email && !!password;

test.describe("tài khoản (Supabase)", () => {
  test.skip(!configured, "Chưa có VITE_SUPABASE_URL / E2E_EMAIL / E2E_PASSWORD trong .env.local");
  test.describe.configure({ mode: "serial" });

  async function login(page: Page) {
    await page.goto("/dang-nhap");
    await page.getByLabel("Email").fill(email!);
    await page.getByLabel("Mật khẩu", { exact: true }).fill(password!);
    await page.getByRole("button", { name: "Đăng nhập" }).click();
    await expect(page.getByRole("heading", { name: /Chào/ })).toBeVisible();
  }

  test("đăng ký: báo kiểm tra email", async ({ page }) => {
    test.skip(!process.env.E2E_SIGNUP_EMAIL, "Đặt E2E_SIGNUP_EMAIL (ví dụ ban+test@gmail.com) để thử đăng ký");
    await page.goto("/dang-ky");
    await page.getByLabel("Email").fill(process.env.E2E_SIGNUP_EMAIL!.replace("@", `+${Date.now()}@`));
    await page.getByLabel("Tên hiển thị").fill("Umi test");
    await page.getByLabel("Mật khẩu (ít nhất 8 ký tự)").fill("umi-test-1234");
    await page.getByLabel("Nhập lại mật khẩu").fill("umi-test-1234");
    await page.getByRole("button", { name: "Đăng ký" }).click();
    await expect(page.getByText(/Kiểm tra email|Tạo tài khoản thành công/)).toBeVisible();
  });

  test("đăng nhập, học, đăng xuất, đăng nhập lại vẫn còn tiến độ", async ({ page }) => {
    await login(page);
    const dlg = page.getByRole("dialog");
    if (await dlg.isVisible().catch(() => false)) await dlg.getByRole("button", { name: /Không/ }).click();
    await studyFlashcards(page);
    await page.goto("/hoc-bai/2");
    const done = page.getByRole("button", { name: "✓ Tôi học xong bài này" });
    if (await done.isVisible()) await done.click();
    await page.waitForTimeout(4000); // chờ đồng bộ (gom 2,5 giây)
    await page.getByRole("button", { name: /Tài khoản của|Mở menu/ }).click();
    await page.getByRole("menuitem", { name: /Đăng xuất/ }).click();
    await expect(page.getByRole("link", { name: "Đăng nhập" }).first()).toBeVisible();
    await page.evaluate(() => localStorage.clear()); // xoá bản sao trên máy: tiến độ phải đến từ Supabase
    await login(page);
    await page.goto("/hoc-bai/2");
    await expect(page.getByText("✓ Bạn đã học xong bài này")).toBeVisible();
    await expect(page.getByText(/Đã thuộc [1-9]\d*\/81 từ/)).toBeVisible();
  });
});
