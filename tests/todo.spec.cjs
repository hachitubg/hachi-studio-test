const { test, expect } = require('@playwright/test');

const url = 'http://127.0.0.1:4173';
const button = (scope, name) => scope.getByRole('button', { name });
const row = (page, title) => page.getByRole('listitem').filter({
  has: page.getByText(title, { exact: true }),
});
const addInput = page => page.getByRole('textbox', { name: 'Việc mới' });
const editField = page => page.getByRole('textbox', { name: 'Sửa tên công việc' });
const edit = task => button(task, /^Sửa:/);
const del = task => button(task, /^Xóa:/);
const summary = page => page.locator('#summary');

async function add(page, title, keyboard = false) {
  const input = addInput(page);
  await input.fill(title);
  if (keyboard) await input.press('Enter');
  else await button(page, 'Thêm việc').click();
}

test.beforeEach(async ({ page }) => {
  await page.goto(url);
});

test('empty state, visible validation, keyboard add, trim and literal text', async ({ page }) => {
  await expect(page.getByRole('heading', { name: 'Việc cần làm' })).toBeVisible();
  await expect(page.getByText('Chưa có công việc nào')).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await add(page, '   ', true);
  await expect(page.locator('#add-error')).toBeVisible();
  await expect(page.getByRole('listitem')).toHaveCount(0);
  await add(page, '   Viết đặc tả MVP   ', true);
  await expect(row(page, 'Viết đặc tả MVP')).toBeVisible();
  const literal = '<b data-demo="literal">Thử</b>';
  await add(page, literal);
  await expect(row(page, literal)).toBeVisible();
  await expect(page.locator('b[data-demo="literal"]')).toHaveCount(0);
});

test('edit cancel, reject blank and persist the selected edit', async ({ page }) => {
  await add(page, 'Viết tài liệu');
  await add(page, 'Chuẩn bị bản thử');
  await edit(row(page, 'Viết tài liệu')).click();
  await editField(page).fill('Không lưu tên này');
  await editField(page).press('Escape');
  await expect(row(page, 'Viết tài liệu')).toBeVisible();
  await expect(row(page, 'Không lưu tên này')).toHaveCount(0);
  await expect(edit(row(page, 'Viết tài liệu'))).toBeFocused();
  await edit(row(page, 'Viết tài liệu')).click();
  await editField(page).fill('   ');
  await editField(page).press('Enter');
  await expect(page.locator('#edit-error')).toBeVisible();
  await editField(page).fill('  Viết hướng dẫn chạy  ');
  await editField(page).press('Enter');
  await expect(row(page, 'Viết hướng dẫn chạy')).toBeVisible();
  await expect(row(page, 'Viết tài liệu')).toHaveCount(0);
  await page.reload();
  await expect(row(page, 'Viết hướng dẫn chạy')).toBeVisible();
  await expect(row(page, 'Chuẩn bị bản thử')).toBeVisible();
});

test('complete, filter, reopen and permanently delete only the selected item', async ({ page }) => {
  await add(page, 'Soát giao diện');
  await add(page, 'Viết báo cáo');
  const a = row(page, 'Soát giao diện'), b = row(page, 'Viết báo cáo');
  await expect(summary(page)).toHaveText('0 / 2 việc đã xong');
  await a.getByRole('checkbox').click();
  await expect(a.getByRole('checkbox')).toBeChecked();
  await expect(summary(page)).toHaveText('1 / 2 việc đã xong');
  await page.reload();
  await expect(a.getByRole('checkbox')).toBeChecked();
  await expect(b.getByRole('checkbox')).not.toBeChecked();
  await button(page, 'Đang làm').click();
  await expect(a).toHaveCount(0);
  await expect(b).toBeVisible();
  await button(page, 'Đã xong').click();
  await expect(a).toBeVisible();
  await expect(b).toHaveCount(0);
  await a.getByRole('checkbox').click();
  await expect(a).toHaveCount(0);
  await expect(summary(page)).toHaveText('0 / 2 việc đã xong');
  await button(page, 'Tất cả').click();
  await expect(a.getByRole('checkbox')).not.toBeChecked();
  await del(b).click();
  await expect(b).toHaveCount(0);
  await page.reload();
  await expect(b).toHaveCount(0);
  await expect(a.getByRole('checkbox')).not.toBeChecked();
});

test('undo restores only the last deletion and survives a reload', async ({ page }) => {
  await add(page, 'Việc giữ lại');
  await add(page, 'Việc bị xóa');
  const kept = row(page, 'Việc giữ lại'), deleted = row(page, 'Việc bị xóa');
  await del(deleted).click();
  await expect(deleted).toHaveCount(0);
  await expect(kept).toBeVisible();
  await button(page, 'Hoàn tác').click();
  await expect(deleted.getByRole('checkbox')).toBeFocused();
  await page.reload();
  await expect(deleted).toBeVisible();
  await expect(kept).toBeVisible();
});

test('regression: another row changing does not erase the current edit draft', async ({ page }) => {
  await add(page, 'Alpha');
  await add(page, 'Beta');
  await edit(row(page, 'Alpha')).click();
  await editField(page).fill('Bản nháp chưa lưu');
  await row(page, 'Beta').getByRole('checkbox').click();
  await expect(editField(page)).toHaveValue('Bản nháp chưa lưu');
  await del(row(page, 'Beta')).click();
  await expect(editField(page)).toHaveValue('Bản nháp chưa lưu');
  await button(page, 'Đã xong').click();
  await expect(editField(page)).toHaveCount(0);
  await button(page, 'Tất cả').click();
  await expect(editField(page)).toHaveValue('Bản nháp chưa lưu');
  await editField(page).press('Enter');
  await expect(row(page, 'Bản nháp chưa lưu')).toBeVisible();
  await page.reload();
  await expect(row(page, 'Bản nháp chưa lưu')).toBeVisible();
  await expect(row(page, 'Beta')).toHaveCount(0);
});

test('storage failure warns while allowing in-memory work', async ({ page }) => {
  await page.addInitScript(() => {
    Storage.prototype.setItem = () => { throw new DOMException('Denied', 'QuotaExceededError'); };
  });
  await page.reload();
  await add(page, 'Việc chưa thể lưu');
  await expect(row(page, 'Việc chưa thể lưu')).toBeVisible();
  await expect(page.locator('#storage-error')).toBeVisible();
  await page.reload();
  await expect(row(page, 'Việc chưa thể lưu')).toHaveCount(0);
});

test('regression: a stale tab does not erase another tab’s saved task', async ({ page, context }) => {
  const other = await context.newPage();
  // Keep the second tab deliberately stale. The write itself must re-read.
  await other.addInitScript(() => addEventListener('storage', event => event.stopImmediatePropagation()));
  await other.goto(url);
  await add(page, 'Từ tab A');
  await expect(row(page, 'Từ tab A')).toBeVisible();
  await page.reload();
  await expect(row(page, 'Từ tab A')).toBeVisible();

  await add(other, 'Từ tab B');
  await expect(row(other, 'Từ tab B')).toBeVisible();
  await page.reload();
  await expect(row(page, 'Từ tab A')).toBeVisible();
  await expect(row(page, 'Từ tab B')).toBeVisible();
});

test('regression: simultaneous additions from one browser context both persist', async ({ page, context }) => {
  const other = await context.newPage();
  await other.goto(url);
  await Promise.all([addInput(page).fill('Cùng lúc A'), addInput(other).fill('Cùng lúc B')]);
  await Promise.all([addInput(page).press('Enter'), addInput(other).press('Enter')]);
  // Wait for both own writes before reloading either tab.
  await expect(page.locator('#status')).toHaveText('Đã thêm: Cùng lúc A');
  await expect(other.locator('#status')).toHaveText('Đã thêm: Cùng lúc B');
  await page.reload();
  await expect(row(page, 'Cùng lúc A')).toBeVisible();
  await expect(row(page, 'Cùng lúc B')).toBeVisible();
});

test('regression: a conflicting rename warns and retains the local draft', async ({ page, context }) => {
  await add(page, 'Tên ban đầu');
  await expect(row(page, 'Tên ban đầu')).toBeVisible();
  const other = await context.newPage();
  await other.goto(url);
  await edit(row(other, 'Tên ban đầu')).click();
  await editField(other).fill('Bản nháp B');
  await edit(row(page, 'Tên ban đầu')).click();
  await editField(page).fill('Tên từ A');
  await editField(page).press('Enter');
  await expect(row(page, 'Tên từ A')).toBeVisible();

  await expect(editField(other)).toHaveValue('Bản nháp B');
  await editField(other).press('Enter');
  await expect(other.locator('#write-conflict')).toContainText('Thẻ khác đã đổi hoặc xóa việc này');
  await expect(editField(other)).toHaveValue('Bản nháp B');
  await page.reload();
  await expect(row(page, 'Tên từ A')).toBeVisible();
});

test('without a write lock, preserve saved data and warn before memory-only work', async ({ page }) => {
  await add(page, 'Việc đã lưu');
  await expect(row(page, 'Việc đã lưu')).toBeVisible();
  await page.addInitScript(() => Object.defineProperty(navigator, 'locks', { value: undefined }));
  await page.reload();
  await expect(page.locator('#storage-error')).toBeVisible();
  await expect(row(page, 'Việc đã lưu')).toBeVisible();
  await add(page, 'Chỉ lưu trong phiên');
  await expect(row(page, 'Chỉ lưu trong phiên')).toBeVisible();
  await page.reload();
  await expect(row(page, 'Việc đã lưu')).toBeVisible();
  await expect(row(page, 'Chỉ lưu trong phiên')).toHaveCount(0);
});

test('desktop and 320px mobile, long title and keyboard; capture screenshots', async ({ page }, info) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await add(page, 'Phác thảo giao diện');
  await add(page, 'Xác nhận tiêu chí nghiệm thu');
  await add(page, 'Kiểm thử lưu dữ liệu trên trình duyệt');
  await row(page, 'Phác thảo giao diện').getByRole('checkbox').click();
  await page.locator('h1').click();
  await page.screenshot({ path: info.outputPath('todo-desktop.jpg'), fullPage: true, quality: 48 });
  await page.setViewportSize({ width: 320, height: 800 });
  const noOverflow = () => page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1);
  await expect.poll(noOverflow).toBe(true);
  await page.screenshot({ path: info.outputPath('todo-mobile.jpg'), fullPage: true, quality: 48 });
  const long = 'Đ'.repeat(100);
  await add(page, long, true);
  await expect(row(page, long)).toBeVisible();
  await expect.poll(noOverflow).toBe(true);
  const checkbox = row(page, long).getByRole('checkbox');
  await checkbox.focus();
  await expect(checkbox).toBeFocused();
  await page.keyboard.press('Space');
  await expect(checkbox).toBeChecked();
});
