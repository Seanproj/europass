import type { Framing } from './framing';
import { getCity } from '../../data/cities';
import type { City } from '../../data/types';
import type { Visit } from '../../db/types';
import type { Game } from '../explore/game';
import { distanceKm } from '../checkin/search';

export const styles = {
  'Dream-Trip': ['드림 트립', '가고 싶은 도시를 탑승권에'],
  Miniature: ['미니어처', '도시 모형과 여행 도장'],
  'Cinematic-Journey': ['시네마틱', '내 사진으로 만든 여행 영화'],
  'Travel-Wrapped': ['여행 결산', '방문 기록을 숫자로 한눈에'],
} as const;
export type Style = keyof typeof styles;
export type Stop = {
  frame?: Framing;
  visitId?: string;
  city: City;
  caption: string;
  photo?: Blob;
  date?: string;
};
export type Story = {
  style: Style;
  title: string;
  stops: Stop[];
  year: string;
  totals: ReturnType<typeof summary>;
};
export const art: Record<string, string> = {
  'pt-lisbon': 'lisbon',
  'gr-santorini': 'santorini',
  'si-bled': 'bled',
  'gb-london': 'london',
  'fr-paris': 'paris',
  'ch-zermatt': 'alps',
  'it-rome': 'rome',
  'it-venice': 'venice',
  'no-tromso': 'tromso',
  'nl-amsterdam': 'amsterdam',
};

export function suggestions(g: Game, first?: string) {
  const winner = g.cup?.round.length === 1 ? g.cup.round[0] : undefined;
  const picks = [first, winner, ...g.favorites, ...g.winners, ...g.cards, ...Object.keys(art)];
  return [...new Set(picks)].filter((id): id is string => !!id && !!getCity(id));
}

export function historyStops(visits: Visit[], year = '') {
  return visits
    .filter((v) => v.date.startsWith(year) && getCity(v.cityId))
    .sort((a, b) => a.date.localeCompare(b.date) || a.createdAt - b.createdAt)
    .map((v) => ({ visitId: v.id, city: getCity(v.cityId)!, date: v.date, caption: '' }));
}
export function summary(stops: Stop[]) {
  let km = 0;
  stops.forEach(({ city }, i) => {
    const prev = stops[i - 1]?.city;
    if (prev) km += distanceKm(prev.lat, prev.lon, city.lat, city.lon);
  });
  return {
    km: Math.round(km),
    countries: new Set(stops.map((s) => s.city.country)).size,
    cities: new Set(stops.map((s) => s.city.id)).size,
  };
}
