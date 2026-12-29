import { it, expect } from 'vitest';
import { empty, ids, pool } from './game';
import { landmark } from './landmarks';
import { editions, taste, styleOf } from './rewards';

it('모든 수집 도시에 그림, 이름, 여행 테마가 있다', () => {
  expect(ids).toHaveLength(138);
  for (const id of ids) {
    expect(landmark(id)[1]).toBeTruthy();
    expect([0, 1, 2]).toContain(styleOf(id));
  }
});
it('기존 수집 기록만으로 희귀 카드를 복구한다', () => {
  const g = { ...empty(), cards: ids.slice(0, 4), winners: ids.slice(0, 1) };
  expect(editions(g).filter((e) => e.unlocked)).toHaveLength(1);
  expect(editions({ ...g, cards: ids.slice(0, 5) })[1]?.unlocked).toBe(true);
  expect(editions({ ...g, cards: ids, winners: ids.slice(0, 5) }).every((e) => e.unlocked)).toBe(true);
  expect(g.cards).toHaveLength(4);
});
it('퀴즈 정답은 취향에 반영하지 않고 우승, 찜과 동점을 구분한다', () => {
  const id = (n: string) => pool.find((c) => c.name.ko === n)!.id;
  const g = { ...empty(), cards: ids };
  expect(taste(g).total).toBe(0);
  const r = taste({ ...g, winners: [id('파리')], favorites: [id('루체른'), id('니스')] });
  expect(r.points).toEqual([2, 2, 0]);
  expect(r.top).toEqual([0, 1]);
  expect(r.suggestions.every((c) => r.top.includes(styleOf(c.id)) && c.id !== id('파리'))).toBe(true);
});
