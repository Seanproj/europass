import { test, expect } from '@playwright/test';
import AxeBuilder from '@axe-core/playwright';

const id = '5cd590ce-d19b-4ab0-8bbc-07fdc5a5cc83';
const title = '친구와 여행지 투표';

test('드림 트립 후보만 전송하고 링크와 투표에는 제목과 자막을 넣지 않는다', async ({ page }) => {
  const requests: Record<string, unknown>[] = [];
  const cities = ['pt-lisbon', 'gr-santorini', 'si-bled'];
  let mine: string | null = null;
  await page.route('**/poll', async (route) => {
    const data = route.request().postDataJSON();
    requests.push(data);
    if (data.action === 'vote') mine = data.choice;
    if (data.action === 'undo') mine = null;
    await route.fulfill({
      headers: { 'Access-Control-Allow-Origin': '*' },
      json: {
        id,
        cities,
        counts: cities.map((c) => Number(c === mine)),
        mine,
        expires: Date.now() + 86400000,
      },
    });
  });
  await page.goto('/?explore&secret=private');
  await page.getByText('나만의 여행 영상 만들기').click();
  await page.getByLabel('영상 제목').fill('비밀여행');
  await page.getByLabel('리스본 자막').fill('개인 자막');
  await page.getByText('이 도시들로 친구 투표').click();
  const poll = page.getByRole('dialog', { name: title });
  await poll.getByText('투표 링크 만들기').click();
  await expect(poll.getByLabel('투표 링크')).toHaveValue('http://localhost:5173/?explore&poll=' + id);
  expect(requests[0]?.cities).toEqual(cities);
  expect(Object.keys(requests[0]!).sort()).toEqual(['action', 'cities', 'owner', 'voter']);
  await poll.getByRole('button', { name: /리스본/ }).click();
  await expect(poll.getByText('리스본에 투표했어요.')).toBeVisible();
  await poll.getByRole('button', { name: /산토리니/ }).click();
  await expect(poll.getByText('현재 1위 · 산토리니')).toBeVisible();
  await poll.getByText('내 투표 취소').click();
  await expect(poll.getByText('내 표를 취소했어요.')).toBeVisible();
  expect(JSON.stringify(requests)).not.toMatch(/비밀여행|개인 자막|private/);
  await poll.getByLabel('닫기').click();
  await expect(page.getByLabel('영상 제목')).toHaveValue('비밀여행');
});
test.describe('친구 초대', () => {
  test.use({ storageState: { cookies: [], origins: [] } });
  test('첫 방문에 투표가 바로 열리고 새로고침해도 내 표가 유지된다', async ({ page }) => {
    let voter = '';
    await page.route('**/poll', async (route) => {
      const data = route.request().postDataJSON();
      if (data.action === 'vote') voter = data.voter;
      const mine = voter === data.voter ? 'fr-paris' : null;
      await route.fulfill({
        headers: { 'Access-Control-Allow-Origin': '*' },
        json: {
          id,
          cities: ['it-rome', 'fr-paris'],
          counts: [1, Number(!!mine)],
          mine,
          expires: Date.now() + 86400000,
        },
      });
    });
    await page.goto('/?explore&poll=' + id);
    const poll = page.getByRole('dialog', { name: title });
    await poll.getByRole('button', { name: /파리/ }).click();
    await expect(poll.getByText(/공동 1위/)).toBeVisible();
    await page.reload();
    await expect(poll.getByRole('button', { name: /파리/ })).toHaveAttribute('aria-pressed', 'true');
    await expect(poll.getByText('투표 삭제')).toHaveCount(0);
    const report = await new AxeBuilder({ page })
      .include('dialog[open]')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(report.violations.map((v) => [v.id, v.nodes.map((n) => n.target)])).toEqual([]);
    await poll.getByLabel('닫기').click();
    await expect(page).toHaveURL(/\?explore$/);
    await page.getByRole('button', { name: title }).click();
    await expect(poll.getByText('최근 투표')).toBeVisible();
  });
  test('깨진 링크는 요청 없이 종료 안내를 표시한다', async ({ page }) => {
    await page.goto('/?explore&poll=bad-url');
    await expect(page.getByText('종료됐거나 찾을 수 없는 투표예요.')).toBeVisible();
  });
});

test('친구 월드컵에서 늦게 도착한 표는 다음 경기에 반영하지 않는다', async ({ page }) => {
  const seed = [
    'fr-paris',
    'it-rome',
    'pt-lisbon',
    'cz-prague',
    'gb-london',
    'it-venice',
    'gr-santorini',
    'si-bled',
  ];
  const games = [{ cities: seed.slice(0, 2), counts: [2, 1], winner: seed[0] }];
  let advanced = false;
  await page.route('**/poll', async (route) => {
    const req = route.request().postDataJSON();
    const headers = { 'Access-Control-Allow-Origin': '*' };
    if (req.action === 'vote') {
      expect(req.match).toBe(0);
      advanced = true;
      return route.fulfill({ headers, status: 409, json: {} });
    }
    await route.fulfill({
      headers,
      json: {
        id,
        cities: advanced ? seed.slice(2, 4) : seed.slice(0, 2),
        counts: [1, 0],
        mine: null,
        expires: Date.now() + 86400000,
        cup: { seed, games: advanced ? games : [] },
      },
    });
  });
  await page.goto('/?explore&poll=' + id);
  const poll = page.getByRole('dialog', { name: title });
  await expect(poll.getByText(/승리 확정/)).toHaveCount(0);
  await poll.getByRole('button', { name: /파리/ }).click();
  await expect(poll.getByText(/최신 결과를 확인/)).toBeVisible();
  await expect(poll.getByRole('button', { name: /리스본/ })).toHaveAttribute('aria-pressed', 'false');
  await expect(poll.getByText('15초 결과 영상 만들기')).toHaveCount(0);
});
