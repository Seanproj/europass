import AxeBuilder from '@axe-core/playwright';
import { expect, test } from '@playwright/test';
test('탐험 홈과 퀴즈 접근성 검사', async ({ page }) => {
  await page.goto('/?explore');
  const main = page.getByRole('main').filter({ hasText: 'EURO PASSPORT' });
  await expect(main.getByText('도시 퀴즈')).toBeVisible();
  for (const quiz of [false, true]) {
    if (quiz) {
      await main.getByText('도시 퀴즈').click();
      await expect(main.getByText('어느 나라에 있는 도시일까요?')).toBeVisible();
    }
    const r = await new AxeBuilder({ page })
      .include('main')
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
      .analyze();
    expect(r.violations.map((v) => [v.id, v.nodes[0]?.failureSummary, v.nodes[0]?.target])).toEqual([]);
  }
});
