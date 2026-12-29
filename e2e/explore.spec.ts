import { test, expect } from '@playwright/test';
import { type DevWindow } from './support/app';
test('여행 없이 월드컵, 재접속, 찜과 퀴즈, 도장 분리', async ({ page }) => {
  await page.goto('/');
  const main = page.getByRole('main').filter({ hasText: 'EURO PASSPORT' });
  const click = async (name: RegExp) => main.getByRole('button', { name }).first().click();
  await page.getByRole('button', { name: '탐험', exact: true }).click();
  await click(/여행지 월드컵/);
  await click(/골목 산책/);
  await click(/여기로 갈래요/);
  await page.reload();
  await click(/이어서 선택하기/);
  for (let i = 2; i <= 7; i++) {
    await expect(main.getByText(i + ' / 7', { exact: true })).toBeVisible();
    await click(/여기로 갈래요/);
  }
  await click(/여행 후보로 찜/);
  await expect(main.getByText('찜 해제')).toBeVisible();
  await click(/^뒤로$/);
  await click(/도시 퀴즈/);
  const options = main.locator('button[data-result]');
  await options.first().click();
  await expect(main.getByText('다음 문제')).toBeVisible();
  await page.reload();
  await click(/이어서 풀기/);
  await expect(main.getByText('다음 문제')).toBeVisible();
  await click(/카드 보기/);
  await click(/역대 우승/);
  await expect(main.getByText('역대 우승 1곳')).toBeVisible();
  await click(/^찜한 도시$/);
  await expect(main.getByText('찜한 도시 1곳')).toBeVisible();
  await click(/WISH LIST/);
  await click(/도시 보기/);
  await expect(page.getByText('여기 다녀왔어요')).toBeVisible();
  await page.waitForFunction(() => !!(window as unknown as DevWindow).__db);
  expect(await page.evaluate(() => (window as unknown as DevWindow).__db.visits.count())).toBe(0);
});

test('탐험 일정에는 일반 탐험 링크만 포함', async ({ page }) => {
  await page.goto('/?explore&city=fr-paris');
  await page.getByText('다시 탐험할 날 정하기').click();
  const download = page.waitForEvent('download');
  await page.getByText('일정 받기 (.ics)').click();
  const { readFile } = await import('node:fs/promises');
  const file = await readFile(await (await download).path(), 'utf8');
  expect(file).toContain('URL:http://localhost:5173/?explore');
  expect(file).not.toContain('fr-paris');
});
