import { getCity } from '../../data/cities';
import { styleOf, pool, themes, type Collection } from './game';
import { todayISO } from '../../lib/date';
export function editions(g: Collection) {
  const countries = new Set(g.cards.map((id) => getCity(id)!.country)).size;
  const rules: [string, string, string, number, number][] = [
    ['파리', '황금빛 출발', '서로 다른 우승 도시', 1, g.winners.length],
    ['베네치아', '달빛 곤돌라', '서로 다른 도시 카드', 5, g.cards.length],
    ['블레트', '비밀의 섬', '카드를 모은 나라', 8, countries],
    ['리스본', '노을빛 승차권', '서로 다른 우승 도시', 5, g.winners.length],
    ['트롬쇠', '오로라 사냥꾼', '서로 다른 도시 카드', 30, g.cards.length],
    ['체르마트', '알프스의 별', '서로 다른 도시 카드', pool.length, g.cards.length],
  ];
  return rules.map(([city, title, goal, target, count], i) => ({
    id: pool.find((c) => c.name.ko === city)!.id,
    title,
    goal,
    target,
    count,
    unlocked: count >= target,
    number: i + 1,
  }));
}
export { styleOf } from './game';
export function taste(g: Collection, day = todayISO(), batch = 0) {
  const points = themes.map(() => 0);
  for (const id of [...g.winners, ...g.winners, ...g.favorites]) {
    const key = styleOf(id);
    points[key] = points[key]! + 1;
  }
  const total = points.reduce((a, b) => a + b, 0);
  const top = points.flatMap((v, i) => (v === Math.max(...points) ? [i] : []));
  const title = !total
    ? '내 취향 찾기'
    : top.length > 1
      ? '다채로운 탐험가'
      : ['골목 산책가', '물빛 여행자', '자연 탐험가'][top[0]!]!;

  // 같은 취향과 주차에는 같은 순서. 주가 바뀌면 다음 세 도시부터 살핀다.
  const signals = [...g.winners, ...g.favorites].sort().join(',');
  function rank(id: string) {
    let h = 2166136261;
    for (const ch of signals + '|' + id) h = Math.imul(h ^ ch.charCodeAt(0), 16777619);
    return h >>> 0;
  }
  const week = Math.floor((Date.parse(day) / 86400000 + 3) / 7);
  const eligible = pool.filter(
    (c) =>
      total > 0 && top.includes(styleOf(c.id)) && !g.winners.includes(c.id) && !g.favorites.includes(c.id),
  );
  const candidates = [false, true].flatMap((owned) => {
    const group = eligible
      .filter((c) => g.cards.includes(c.id) === owned)
      .sort((a, b) => rank(a.id) - rank(b.id));
    const offset = ((week + batch) * 3) % Math.max(1, group.length);
    return [...group.slice(offset), ...group.slice(0, offset)];
  });
  const suggestions: typeof pool = [];
  for (const owned of [false, true]) {
    const group = candidates.filter((c) => g.cards.includes(c.id) === owned);
    for (const c of group) {
      if (suggestions.length === 3) break;
      if (!suggestions.some((a) => a.country === c.country)) suggestions.push(c);
    }
    suggestions.push(...group.filter((c) => !suggestions.includes(c)).slice(0, 3 - suggestions.length));
  }
  return { points, total, top, title, suggestions, more: candidates.length > 3 };
}
