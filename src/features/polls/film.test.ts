import { expect, test } from 'vitest';
import { winners } from './film';

const result = { id: 'example', cities: ['it-rome', 'fr-paris'], counts: [1, 1], mine: null, expires: 1 };
test('일반 투표는 공동 1위를 모두 표시하고 표가 없으면 선두가 없다', () => {
  expect(winners(result)).toEqual(result.cities);
  expect(winners({ ...result, counts: [0, 0] })).toEqual([]);
  expect(winners({ ...result, counts: [1, 2] })).toEqual(['fr-paris']);
});
test('결승 동점일 때는 확정된 우승 도시만 영상에 표시한다', () => {
  const games = Array.from({ length: 7 }, () => ({ ...result, winner: 'fr-paris' }));
  expect(winners({ ...result, cup: { seed: [], games } })).toEqual(['fr-paris']);
});
