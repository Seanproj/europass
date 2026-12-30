import { test, expect } from '@playwright/test';
import { blockTiles, openApp, seed, makeJpeg } from './support/app';
test('여행 기록 없이 드림 트립 편집과 MP4 저장', async ({ page }) => {
  await page.goto('/?explore');
  await page.getByText('나만의 여행 영상 만들기').click();
  const dialog = page.getByRole('dialog');
  await expect(dialog.getByRole('button', { name: /드림 트립/ })).toHaveAttribute('aria-pressed', 'true');
  await dialog.getByLabel('리스본 빼기').click();
  await dialog.getByLabel('영상 도시 검색').fill('파리');
  await dialog.getByText('+ 파리', { exact: true }).click();
  await dialog.getByLabel('파리 위로').click();
  await dialog.getByLabel('파리 자막').fill('다음 여행지');
  await dialog.getByText('15초 영상 만들기').click();
  const link = dialog.getByText('MP4 저장');
  await expect(link).toBeVisible({ timeout: 45000 });
  const download = page.waitForEvent('download');
  await link.click();
  expect((await download).suggestedFilename()).toMatch(/Dream-Trip.mp4$/);
  await dialog.getByText('다시 편집').click();
  await expect(dialog.getByLabel('파리 자막')).toHaveValue('다음 여행지');
});
test('프로필의 결산과 시네마틱은 실제 도장과 선택한 사진을 사용한다', async ({ page }) => {
  await blockTiles(page);
  await openApp(page);
  await seed(page);
  await page.goto('/?profile');
  await page.getByText('나만의 여행 영상 만들기').click();
  const dialog = page.getByRole('dialog');
  await dialog.getByText('여행 결산', { exact: true }).click();
  await expect(dialog.getByText(/방문 도장 6개/)).toBeVisible();
  await dialog.getByText('시네마틱', { exact: true }).click();
  const make = dialog.getByText('15초 영상 만들기');
  await expect(make).toBeDisabled();
  const jpg = await makeJpeg(page);
  for (const input of await dialog.locator('input[type=file]').all()) {
    await expect(input).toBeEnabled();
    await input.setInputFiles({ name: 'one.jpg', mimeType: 'image/jpeg', buffer: jpg });
  }
  await expect(make).toBeEnabled();
  await make.click();
  await dialog.getByText('만들기 취소').click();
  await expect(make).toBeEnabled();
});

test('랜드마크 엽서와 제목을 포함한 MP4를 기기 공유창에 전달한다', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', {
      value: async (data: ShareData) => {
        const f = data.files![0]!;
        document.body.dataset.shared = [data.title, f.name, f.type, f.size > 1024].join('|');
      },
    });
  });
  await page.goto('/?explore');
  await page.getByText('나만의 여행 영상 만들기').click();
  const d = page.getByRole('dialog');
  await d.getByLabel('리스본 빼기').click();
  await d.getByLabel('영상 도시 검색').fill('프라하');
  await d.getByText('+ 프라하', { exact: true }).click();
  await d.getByLabel('영상 제목').fill('우리의 유럽');
  await d.getByLabel('저장할 영상에 효과음 넣기').uncheck();
  await d.getByText('15초 영상 만들기').click();
  await d.getByRole('button', { name: '공유', exact: true }).click({ timeout: 45000 });
  await expect(page.locator('body')).toHaveAttribute(
    'data-shared',
    '우리의 유럽|EuroPassport-Dream-Trip.mp4|video/mp4|true',
  );
});

test('편집 중 닫기와 뒤로 가기를 취소하면 제목이 유지된다', async ({ page }) => {
  await page.goto('/?explore');
  await page.getByText('나만의 여행 영상 만들기').click();
  const title = page.getByLabel('영상 제목');
  await title.fill('다음 여행');
  page.once('dialog', (d) => d.dismiss());
  await page.keyboard.press('Escape');
  await expect(title).toHaveValue('다음 여행');
  page.once('dialog', (d) => d.dismiss());
  await page.goBack();
  await expect(title).toHaveValue('다음 여행');
  page.once('dialog', (d) => d.accept());
  await page.getByRole('dialog').getByLabel('닫기').click();
  await expect(title).toHaveCount(0);
});

test('도시를 교체하거나 취소해도 자막이 남는다', async ({ page }) => {
  await page.goto('/?explore');
  await page.getByText('나만의 여행 영상 만들기').click();
  const d = page.getByRole('dialog');
  await d.getByLabel('리스본 자막').fill('해 질 무렵');
  await d.getByLabel('리스본 교체').click();
  await d.getByLabel('교체 취소').click();
  await expect(d.getByLabel('리스본 자막')).toHaveValue('해 질 무렵');
  await d.getByLabel('리스본 교체').click();
  await d.getByLabel('영상 도시 검색').fill('프라하');
  await d.getByText('교체 · 프라하', { exact: true }).click();
  await expect(d.getByLabel('프라하 자막')).toHaveValue('해 질 무렵');
  await expect(d.getByLabel('리스본 자막')).toHaveCount(0);
});

test('시네마틱 구도를 편집하고 공유를 취소해도 다시 편집할 수 있다', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(navigator, 'canShare', { value: () => true });
    Object.defineProperty(navigator, 'share', {
      value: async () => {
        throw new DOMException('cancel', 'AbortError');
      },
    });
  });
  await page.goto('/?explore');
  await page.getByText('나만의 여행 영상 만들기').click();
  const d = page.getByRole('dialog');
  await d.getByText('시네마틱', { exact: true }).click();
  await d.getByText('+ 리스본', { exact: true }).click();
  await d
    .locator('input[type=file]')
    .setInputFiles({ name: 'one.jpg', mimeType: 'image/jpeg', buffer: await makeJpeg(page) });
  await expect(d.getByText('전체 보기', { exact: true })).toHaveAttribute('aria-pressed', 'true');
  await d.getByText('화면 채우기').click();
  await d.getByLabel('리스본 좌우 초점').fill('90');
  await d.getByText('15초 영상 만들기').click();
  await d.getByRole('button', { name: '공유', exact: true }).click({ timeout: 45000 });
  await expect(d.getByText(/공유를 취소했어요/)).toBeVisible();
  await d.getByText('다시 편집').click();
  await expect(d.getByLabel('리스본 좌우 초점')).toHaveValue('90');
});
