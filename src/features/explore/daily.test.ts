import { it, expect } from 'vitest';
import { getCity } from '../../data/cities';
import {
  beginCup,
  dailyCities,
  empty,
  ids,
  playQuiz,
  question,
  reward,
  startDaily,
  startHunt,
  styleOf,
  type Game,
} from './game';
import { taste } from './rewards';

it.each([-1, 0, 1, 2])('테마 %i 같은 대진 재사용 방지', (theme) => {
  const g = beginCup(empty(), theme);
  const next = beginCup(g, theme);
  const all = [...g.cup!.round, ...next.cup!.round];
  expect(new Set(all).size).toBe(16);
  expect(all.every((id) => theme === -1 || styleOf(id) === theme)).toBe(true);
});
it('첫 138개 일일 문제는 중복 없이 전 도시를 다룬다', () => {
  const cities = Array.from({ length: 28 }, (_, n) =>
    dailyCities(new Date(Date.UTC(2026, 1, 1 + n)).toISOString().slice(0, 10)),
  ).flat();
  expect(new Set(cities.slice(0, 138))).toEqual(new Set(ids));
});
it('일일 5문제 저장과 날짜 변경, 일반 모드 진행 유지', () => {
  const day = '2026-03-01';
  const quiz = question();
  let g = startDaily({ ...empty(), quiz }, day);
  for (const id of dailyCities(day)) {
    g = playQuiz(g, 'daily', day, getCity(id)!.country);
    expect(startDaily(g, day)).toBe(g);
    g = playQuiz(g, 'daily', day);
  }
  expect(g.quiz).toBe(quiz);
  expect(g.challenge?.quiz.correct).toBe(5);
  expect(g.streak).toBe(1);
  expect(startDaily(g, '2026-03-02').challenge?.quiz.count).toBe(0);
  expect(playQuiz(g, 'daily', '2026-03-02', 'DE')).toBe(g);
});
it('서로 다른 카드 세 장을 모으면 하루 한 번 연속 탐험으로 계산한다', () => {
  const complete = (g: Game, day: string) => ids.slice(0, 4).reduce((state, id) => reward(state, id, day), g);
  const a = complete(empty(), '2026-03-28');
  const b = complete(a, '2026-03-29');
  expect(b.streak).toBe(2);
  expect(complete(b, '2026-03-31').streak).toBe(1);
});
it('마지막 한 장만 남아도 미수집 퀴즈가 동작한다', () => {
  const g = startHunt({ ...empty(), cards: ids.slice(1) });
  expect(g.hunt?.queue).toEqual(ids.slice(0, 1));
  const all = playQuiz(g, 'hunt', '2026-02-01', getCity(ids[0]!)!.country);
  expect(startHunt(all).hunt).toBeUndefined();
});
it('취향 추천은 같은 주에 유지하고 우승 도시와 주차가 바뀌면 달라진다', () => {
  const suggest = (id: string, day = '2026-03-02') => taste({ ...empty(), winners: [id] }, day).suggestions;
  const a = suggest('fr-paris');
  expect(new Set(a.map((c) => c.country)).size).toBe(3);
  expect(a).toEqual(suggest('fr-paris', '2026-03-08'));
  expect(a).not.toEqual(suggest('fr-paris', '2026-03-09'));
  expect(a).not.toEqual(suggest('it-rome'));
});
