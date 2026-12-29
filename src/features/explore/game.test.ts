import { describe, expect, it } from 'vitest';
import { empty, ids, startCup, vote, answer, question, nextQuestion, reward, type Game } from './game';
import { getCity } from '../../data/cities';

describe('탐험', () => {
  it.each([-1, 0, 1, 2])('주제 %i 8강부터 결승까지 우승 카드만 지급', (theme) => {
    let g: Game = { ...empty(), cup: startCup(theme) };
    expect(new Set(g.cup!.round).size).toBe(8);
    for (let i = 0; i < 7; i++) {
      expect(g.cards).toEqual([]);
      g = vote(g, g.cup!.round[0]!, 'day');
    }
    expect(g.cards).toHaveLength(1);
    expect(g.cards).toEqual(g.winners);
    expect(g.cards).toEqual(g.cup!.round);
  });
  it('오답은 세 문제 뒤 복습, 중복 정답 방지, 라운드 경계', () => {
    let g: Game = { ...empty(), quiz: question(ids.slice(0, 2)) };
    const id = g.quiz!.queue[0]!;
    const wrong = g.quiz!.choices.find((c) => c !== getCity(id)!.country)!;
    g = answer(g, wrong, 'day');
    expect(g.cards).toEqual([]);
    expect(answer(g, getCity(id)!.country, 'day')).toBe(g);
    for (let i = 0; i < 4; i++) {
      const quiz = nextQuestion(g.quiz!);
      expect(quiz.queue[0] === id).toBe(i === 3);
      expect(new Set(quiz.choices).size).toBe(4);
      g = answer({ ...g, quiz }, getCity(quiz.queue[0]!)!.country, 'day');
    }
    expect(g.quiz?.correct).toBe(4);
    expect(g.cards).toHaveLength(4);
    expect(nextQuestion(g.quiz!).count).toBe(0);
  });
  it('새 날짜에 오늘의 진행만 초기화', () => {
    const g = reward(reward(empty(), ids[0]!, 'a'), ids[1]!, 'a');
    expect(reward(g, ids[0]!, 'a').daily).toHaveLength(2);
    expect(reward(g, ids[0]!, 'b').daily).toHaveLength(1);
    expect(reward(g, ids[0]!, 'b').cards).toHaveLength(2);
  });
});
