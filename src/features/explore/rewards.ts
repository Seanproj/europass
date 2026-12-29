import { getCity } from '../../data/cities';
import { places, pool, themes, type Collection } from './game';
import { landmark } from './landmarks';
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
const nature = ['glide', 'lake', 'peak', 'cable', 'island', 'aurora', 'falls', 'fair'];
const waterside = [
  'jet',
  'bridge',
  'arch',
  'iron',
  'covered',
  'cablebridge',
  'harbor',
  'canal',
  'gondola',
  'blue',
  'beach',
  'palm',
  'mill',
  'wave',
];
export function styleOf(id: string) {
  const k = landmark(id)[0];
  return places[getCity(id)!.name.ko]?.[0] ?? (nature.includes(k) ? 2 : waterside.includes(k) ? 1 : 0);
}
export function taste(g: Collection) {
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
  const suggestions = total
    ? pool
        .filter(
          (c) => top.includes(styleOf(c.id)) && !g.winners.includes(c.id) && !g.favorites.includes(c.id),
        )
        .sort((a, b) => Number(g.cards.includes(a.id)) - Number(g.cards.includes(b.id)))
        .slice(0, 3)
    : [];
  return { points, total, top, title, suggestions };
}
