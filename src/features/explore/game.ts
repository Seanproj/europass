import { CITIES, getCity } from '../../data/cities';

export const themes = ['골목 산책', '물가에서', '자연 속으로'];
export const places: Record<string, [number, string]> = {
  파리: [0, '센강을 따라 헌책방 산책'],
  프라하: [0, '해 뜰 무렵 카를교 건너기'],
  로마: [0, '광장 분수 앞에서 젤라토'],
  콜마르: [0, '목조 주택 사이 골목 탐방'],
  리스본: [0, '노란 트램을 타고 언덕으로'],
  빈: [0, '오래된 카페에서 커피 한 잔'],
  에든버러: [0, '성 아래 로열 마일 걷기'],
  세비야: [0, '오렌지 나무 아래 타파스'],
  베네치아: [1, '수상 버스로 대운하 한 바퀴'],
  루체른: [1, '호숫가에서 카펠교 건너기'],
  산토리니: [1, '하얀 지붕 너머 노을 보기'],
  니스: [1, '자갈 해변과 해안 산책로'],
  암스테르담: [1, '자전거로 운하 옆 달리기'],
  포르투: [1, '도루강 위 철교 건너기'],
  두브로브니크: [1, '성벽 위에서 만나는 아드리아해'],
  코펜하겐: [1, '알록달록한 뉘하운 항구'],
  잘츠부르크: [2, '산 위 요새에서 알프스 조망'],
  체르마트: [2, '마터호른의 아침 햇살'],
  블레트: [2, '호수 한가운데 작은 섬으로'],
  인터라켄: [2, '두 호수 사이 패러글라이딩'],
  할슈타트: [2, '호숫가 산자락 따라 걷기'],
  트롬쇠: [2, '한겨울 밤 오로라 기다리기'],
  퓌센: [2, '숲속에서 동화 같은 성 찾기'],
  인스브루크: [2, '케이블카 타고 눈 덮인 능선으로'],
};
export const pool = CITIES.filter((c) => c.tier === 1);
export const ids = pool.map((c) => c.id);
export const codes = [...new Set(pool.map((c) => c.country))];
export function shuffle<T>(input: T[]) {
  const a = [...input];
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [a[i], a[j]] = [a[j]!, a[i]!];
  }
  return a;
}
export type Cup = { theme: number; round: string[]; next: string[]; picks: number };
export function startCup(theme: number): Cup {
  const candidates = pool.filter(
    (c) => places[c.name.ko] && (theme === -1 || places[c.name.ko]![0] === theme),
  );
  return {
    theme,
    round: shuffle(candidates)
      .slice(0, 8)
      .map((c) => c.id),
    next: [],
    picks: 0,
  };
}
export function advance(cup: Cup, id: string): Cup {
  if (cup.round.length < 2 || !cup.round.slice(0, 2).includes(id)) return cup;
  const next = [...cup.next, id];
  return {
    ...cup,
    picks: cup.picks + 1,
    ...(cup.round.length === 2 ? { round: next, next: [] } : { round: cup.round.slice(2), next }),
  };
}
export type Quiz = { queue: string[]; choices: string[]; answer?: string; count: number; correct: number };
export function question(queue: string[] = [], count = 0, correct = 0): Quiz {
  const remaining = queue.length ? queue : shuffle(ids);
  const code = getCity(remaining[0]!)!.country;
  return {
    queue: remaining,
    choices: shuffle([code, ...shuffle(codes.filter((c) => c !== code)).slice(0, 3)]),
    count,
    correct,
  };
}
export function nextQuestion(q: Quiz) {
  const rest = q.queue.slice(1);
  if (q.answer !== getCity(q.queue[0]!)!.country) {
    if (rest.length < 3) rest.push(...shuffle(ids.filter((id) => !q.queue.includes(id))));
    rest.splice(3, 0, q.queue[0]!);
  }
  return question(rest, q.count % 5, q.count === 5 ? 0 : q.correct);
}
export type Collection = { cards: string[]; favorites: string[]; winners: string[] };
export type Game = Collection & { cup?: Cup; quiz?: Quiz; day?: string; daily?: string[]; revision: number };
export function empty(): Game {
  return { cards: [], favorites: [], winners: [], revision: 0 };
}
export function add(list: string[], id: string) {
  return list.includes(id) ? list : [id, ...list];
}
export function reward(g: Game, id: string, day: string): Game {
  return { ...g, cards: add(g.cards, id), day, daily: add(g.day === day ? (g.daily ?? []) : [], id) };
}
export function vote(g: Game, id: string, day: string) {
  if (!g.cup) return g;
  const cup = advance(g.cup, id);
  if (cup === g.cup || cup.round.length !== 1) return { ...g, cup };
  return { ...reward(g, id, day), cup, winners: add(g.winners, id) };
}
export function answer(g: Game, code: string, day: string) {
  const q = g.quiz;
  if (!q || q.answer || !q.choices.includes(code)) return g;
  const id = q.queue[0]!;
  const right = getCity(id)!.country === code;
  return {
    ...(right ? reward(g, id, day) : g),
    quiz: { ...q, answer: code, count: q.count + 1, correct: q.correct + Number(right) },
  };
}
