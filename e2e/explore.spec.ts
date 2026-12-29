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

test('지도 없이 직접 탐험, 우승 카드 해제와 취향 분석 후 지도 복귀', async ({ page }) => {
  const requested: string[] = [];
  page.on('request', (req) => {
    if (req.url().includes('MapView')) requested.push(req.url());
  });
  await page.goto('/?explore');
  const m = page.getByRole('main').filter({ hasText: 'EURO PASSPORT' });
  const click = async (text: string) => m.getByText(text, { exact: true }).first().click();
  const back = () => m.getByRole('button', { name: '뒤로', exact: true }).click();
  await click('여행지 월드컵');
  await click('물가에서');
  for (let j = 1; j <= 7; j++) {
    await expect(m.getByText(j + ' / 7', { exact: true })).toBeVisible();
    await click('여기로 갈래요');
  }
  await m.getByText(/희귀 카드 획득/).click();
  await click('황금빛 출발');
  await expect(m.getByText('에펠탑')).toBeVisible();
  await page.reload();
  await click('여행 취향');
  await expect(m.getByText('물빛 여행자', { exact: true })).toBeVisible();
  await expect(m.getByText('2점', { exact: true })).toBeVisible();
  expect(requested).toHaveLength(0);
  await back();
  await back();
  await page.waitForFunction(() => !!(window as unknown as DevWindow).__map);
});

test('기존 카드 복원 시 희귀 카드 소급, 모바일 목록은 12장씩 표시', async ({ page }) => {
  await page.goto('/');
  await page.waitForFunction(() => !!(window as unknown as DevWindow).__db);
  const ids = (await import('../src/data/cities.json', { with: { type: 'json' } })).default
    .filter((c) => c.tier === 1)
    .map((c) => c.id);
  await page.evaluate(
    async (cards) =>
      (window as unknown as DevWindow).__db.settings.put({
        key: 'explore',
        value: { cards, favorites: [], winners: [], revision: 2 },
      }),
    ids,
  );
  await page.goto('/?explore');
  const m = page.getByRole('main').filter({ hasText: 'EURO PASSPORT' });
  await m.getByText('희귀 카드', { exact: true }).click();
  await expect(m.getByRole('button', { name: /알프스의 별/ })).toBeEnabled();
  await m.getByRole('button', { name: '뒤로', exact: true }).click();
  await m
    .getByText(/탐험 카드 ·/)
    .first()
    .click();
  await expect(m.getByRole('button', { name: /NO\./ })).toHaveCount(12);
  await m.getByText(/더 보기/).click();
  await expect(m.getByRole('button', { name: /NO\./ })).toHaveCount(24);
});

test('오늘의 도전은 새로고침 후 이어지고 일반 퀴즈와 분리된다', async ({ page }) => {
  await page.goto('/?explore');
  const btn = (name: RegExp) => page.getByRole('button', { name }).first();
  await btn(/도시 퀴즈/).click();
  await page.locator('button[data-result]').first().click();
  await page.getByText('다음 문제').waitFor();
  await btn(/^뒤로$/).click();
  await btn(/오늘의 다섯 도시/).click();
  for (let n = 1; n <= 5; n++) {
    await expect(page.getByText(n + ' / 5', { exact: true })).toBeVisible();
    await page.locator('button[data-result]').first().click();
    if (n === 1) {
      await page.getByText('다음 문제').waitFor();
      await page.reload();
      await btn(/오늘의 다섯 도시/).click();
    }
    await btn(n === 5 ? /탐험 홈으로/ : /다음 문제/).click();
  }
  await expect(btn(/오늘의 다섯 도시/)).toContainText('완료');
  await btn(/도시 퀴즈/).click();
  await expect(btn(/다음 문제/)).toBeVisible();
  await btn(/^뒤로$/).click();
  await btn(/희귀 카드/).click();
  await btn(/미수집 도시 퀴즈/).click();
  await expect(page.locator('button[data-result]')).toHaveCount(4);
});
