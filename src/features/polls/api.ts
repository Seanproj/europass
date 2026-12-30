import { db } from '../../db/db';
import { getCity } from '../../data/cities';

const endpoint = 'https://europass-friends-vote.appealinghibiscus32.chatgpt.site/poll';
export interface Room {
  id: string;
  voter: string;
  owner?: string;
  cities: string[];
  expires: number;
}
export interface Match {
  cities: string[];
  counts: number[];
  winner: string;
}
export interface Bracket {
  seed: string[];
  games: Match[];
}
export interface Result {
  cup?: Bracket;
  id: string;
  cities: string[];
  counts: number[];
  mine: string | null;
  expires: number;
}
export class Changed extends Error {}
export class Closed extends Error {}
export const linkFor = (id: string) => new URL('?explore&poll=' + encodeURIComponent(id), location.href).href;

type RequestData =
  | { action: 'create'; cup?: boolean; cities: string[]; owner: string; voter: string }
  | { action: 'read' | 'undo'; match?: number; id: string; voter: string }
  | {
      action: 'advance';
      id: string;
      owner: string;
      voter: string;
      match: number;
      counts: number[];
      choice: string;
    }
  | { action: 'vote'; match?: number; id: string; choice: string; voter: string }
  | { action: 'delete'; id: string; owner: string; voter: string };

async function request(data: RequestData) {
  const response = await fetch(endpoint, {
    method: 'POST',
    credentials: 'omit',
    referrerPolicy: 'no-referrer',
    body: JSON.stringify(data),
    signal: AbortSignal.timeout(12000),
  });
  if (response.status === 409) throw new Changed();
  if (response.status === 404) throw new Closed();
  if (!response.ok) throw Error('poll');
  return response.json();
}
function validCup({ cup, cities }: Result) {
  if (
    !cup ||
    !Array.isArray(cup.seed) ||
    cup.seed.length !== 8 ||
    new Set(cup.seed).size !== 8 ||
    !cup.seed.every((id) => typeof id === 'string' && getCity(id)) ||
    !Array.isArray(cup.games) ||
    cup.games.length > 7
  )
    return false;
  const queue = [...cup.seed];
  for (const game of cup.games) {
    if (
      !game ||
      !Array.isArray(game.cities) ||
      game.cities.length !== 2 ||
      game.cities[0] !== queue.shift() ||
      game.cities[1] !== queue.shift() ||
      !Array.isArray(game.counts) ||
      game.counts.length !== 2 ||
      !game.counts.every((n) => Number.isSafeInteger(n) && n >= 0) ||
      !Math.max(...game.counts) ||
      game.counts[game.cities.indexOf(game.winner)] !== Math.max(...game.counts)
    )
      return false;
    queue.push(game.winner);
  }
  const pair = cup.games[6]?.cities ?? queue;
  return cities.length === 2 && cities[0] === pair[0] && cities[1] === pair[1];
}
export async function result(data: Exclude<RequestData, { action: 'delete' }>): Promise<Result> {
  const x = await request(data);
  if (
    !x ||
    !validPollId(x.id) ||
    ('id' in data && data.id !== x.id) ||
    !Number.isFinite(x.expires) ||
    !Array.isArray(x.cities) ||
    x.cities.length < 2 ||
    x.cities.length > 3 ||
    !x.cities.every((id: string) => typeof id === 'string' && getCity(id)) ||
    !Array.isArray(x.counts) ||
    x.counts.length !== x.cities.length ||
    !x.counts.every((n: number) => Number.isSafeInteger(n) && n >= 0) ||
    (x.cup !== undefined && !validCup(x)) ||
    (x.mine !== null && !x.cities.includes(x.mine))
  )
    throw Error('poll');
  return x;
}
export function validPollId(id: string) {
  return /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/.test(id);
}
export async function recent() {
  return ((await db.settings.get('friendPolls'))?.value as Room[] | undefined) ?? [];
}
// 같은 초대를 여러 탭에서 열어도 이 기기의 투표 키는 하나만 남긴다.
async function retain(room: Room) {
  return db.transaction('rw', db.settings, async () => {
    const all = await recent();
    const current = all.find((p) => p.id === room.id) ?? room;
    await db.settings.put({
      key: 'friendPolls',
      value: [current, ...all.filter((p) => p.id !== room.id && p.expires > Date.now())],
    });
    return current;
  });
}
export async function create(cities: string[]) {
  const voter = crypto.randomUUID(),
    owner = crypto.randomUUID();
  const x = await result({
    action: 'create',
    cities,
    voter,
    owner,
    ...(cities.length === 8 ? { cup: true } : {}),
  });
  const room = { id: x.id, cities: x.cup?.seed ?? x.cities, expires: x.expires, voter, owner };
  try {
    return await retain(room);
  } catch (e) {
    await request({ action: 'delete', id: x.id, owner, voter }).catch(() => undefined);
    throw e;
  }
}
export async function join(id: string) {
  if (!validPollId(id)) throw new Closed();
  const saved = (await recent()).find((p) => p.id === id);
  if (saved) return saved;
  const voter = crypto.randomUUID();
  const x = await result({ action: 'read', id, voter });
  return retain({ id, voter, cities: x.cup?.seed ?? x.cities, expires: x.expires });
}
export async function forget(id: string) {
  await db.transaction('rw', db.settings, async () =>
    db.settings.put({ key: 'friendPolls', value: (await recent()).filter((p) => p.id !== id) }),
  );
}
export async function remove({ id, owner, voter }: Room) {
  if (!owner) throw Error('owner');
  await request({ action: 'delete', id, owner, voter });
  await forget(id);
}
