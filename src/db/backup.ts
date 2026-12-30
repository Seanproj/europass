import { isCompleteDate } from '../lib/date';
import { empty, ids, type Game, type Collection } from '../features/explore/game';
import { strFromU8, strToU8, unzipSync, zipSync, type Zippable } from 'fflate';
import { removeVisits, type PassportDB } from './db';
import type { Profile, Visit } from './types';
import {
  convertV0Profile,
  convertV0Visit,
  isV0Visit,
  mergeVisits,
  type MigrationResult,
  type V0Profile,
} from './migrate-v0';

export class BackupFormatError extends Error {}

/** v0 백업 JSON인지 확인 — { app: 'euro-passport', version: 1, settings, visits[] } */
export function isV0Backup(
  x: unknown,
): x is { app: 'euro-passport'; version: 1; settings?: V0Profile; visits: unknown[] } {
  if (!x || typeof x !== 'object') return false;
  const b = x as Record<string, unknown>;
  return b.app === 'euro-passport' && b.version === 1 && Array.isArray(b.visits);
}

/** v0 백업 파일 내용(문자열 또는 파싱된 객체)을 v1 DB로 가져온다 */
export async function importV0Backup(db: PassportDB, input: string | unknown): Promise<MigrationResult> {
  let data: unknown = input;
  if (typeof input === 'string') {
    try {
      data = JSON.parse(input);
    } catch {
      throw new BackupFormatError('JSON 형식이 아니에요');
    }
  }
  if (!isV0Backup(data)) throw new BackupFormatError('Euro Passport 백업 파일이 아니에요');

  const visits = data.visits.filter(isV0Visit).map(convertV0Visit);
  return db.transaction('rw', db.visits, db.settings, db.tombstones, async () => {
    const result = await restoreVisits(db, visits);
    if (data.settings && !(await db.settings.get('profile')))
      await db.settings.put({ key: 'profile', value: convertV0Profile(data.settings) });
    return result;
  });
}

/** v1 백업 (zip 안의 backup.json). 사진은 zip 안의 photos/ 파일로 따로 둔다 */
export interface BackupV2 {
  app: 'euro-passport';
  version: 2;
  exportedAt: string;
  profile?: Profile;
  explore?: Collection;
  visits: (Omit<Visit, 'photos'> & { photos: string[] })[];
}

const MANIFEST = 'backup.json';
const EXT: Record<string, string> = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp',
  'image/gif': 'gif',
};
const MIME = Object.fromEntries(Object.entries(EXT).map(([type, ext]) => [ext, type]));

/** 모든 기록을 zip 하나로: backup.json + photos/<방문 id>-<순번>.<확장자> */
export async function exportBackup(db: PassportDB, now = new Date()): Promise<Uint8Array> {
  const [visits, profile, explore] = await Promise.all([
    db.visits.toArray(),
    db.settings.get('profile'),
    db.settings.get('explore'),
  ]);
  const files: Zippable = {};
  const manifest: BackupV2 = {
    app: 'euro-passport',
    version: 2,
    exportedAt: now.toISOString(),
    ...(profile ? { profile: profile.value as Profile } : {}),
    visits: [],
  };
  if (explore) {
    const { cards, favorites, winners } = explore.value as Game;
    manifest.explore = { cards, favorites, winners };
  }
  for (const v of visits) {
    const names: string[] = [];
    for (const [i, blob] of v.photos.entries()) {
      const name = `photos/${v.id}-${i + 1}.${EXT[blob.type] ?? 'bin'}`;
      // 사진은 이미 압축된 형식이라 다시 압축하지 않는다
      files[name] = [new Uint8Array(await blob.arrayBuffer()), { level: 0 }];
      names.push(name);
    }
    // 동기화 표시는 이 기기에만 해당해서 백업에 넣지 않는다
    manifest.visits.push({ ...withoutSync(v), photos: names });
  }
  files[MANIFEST] = strToU8(JSON.stringify(manifest, null, 2));
  return zipSync(files);
}

/** 동기화 표시(syncedAt)는 이 기기에만 해당한다: 백업에 넣지 않고, 가져온 기록은 새로 올릴 변경으로 본다 */
function withoutSync<T extends { syncedAt?: unknown }>(v: T): Omit<T, 'syncedAt'> {
  const copy = { ...v };
  delete copy.syncedAt;
  return copy;
}

export function backupFileName(now = new Date()): string {
  const d = now.toISOString().slice(0, 10);
  return `euro-passport-${d}.zip`;
}

function isBackupV2(x: unknown): x is BackupV2 {
  if (!x || typeof x !== 'object') return false;
  const b = x as Record<string, unknown>;
  return b.app === 'euro-passport' && b.version === 2 && Array.isArray(b.visits);
}

function isVisitRow(x: unknown): x is BackupV2['visits'][number] {
  if (!x || typeof x !== 'object') return false;
  const v = x as Record<string, unknown>;
  return typeof v.id === 'string' && typeof v.cityId === 'string' && typeof v.date === 'string';
}

export interface ImportResult extends MigrationResult {
  /** 'v0' = 이전 버전 JSON, 'v1' = 이 앱의 zip */
  format: 'v0' | 'v1';
  collection?: Record<keyof Collection, number>;
  profile?: 'added' | 'kept';
}

// 실제로 사라진 방문을 명시적으로 복원할 때만 이전 삭제 표시보다 새 버전을 만든다.
async function restoreVisits(db: PassportDB, visits: Visit[]) {
  const keys = visits.map((v) => v.id);
  const existing = await db.visits.bulkGet(keys);
  const deleted = await db.tombstones.bulkGet(keys);
  const linked = await db.settings.get('sync');
  const restore: string[] = [];
  const rows = visits.map((v, i) => {
    if (existing[i] || (!linked && !deleted[i])) return v;
    restore.push(v.id);
    return { ...v, updatedAt: Math.max(v.updatedAt, Date.now() + 1, (deleted[i]?.deletedAt ?? 0) + 1) };
  });
  await db.tombstones.bulkDelete(restore);
  return mergeVisits(db, rows);
}

async function unpackVisits(data: BackupV2, files: Record<string, Uint8Array>) {
  const visits: Visit[] = [];
  const seen = new Set<string>();
  const bad: string[] = [];
  for (const row of data.visits) {
    if (
      !isVisitRow(row) ||
      !row.id ||
      !row.cityId ||
      !isCompleteDate(row.date) ||
      (row.endDate !== undefined && (!isCompleteDate(row.endDate) || row.endDate < row.date)) ||
      typeof row.note !== 'string' ||
      seen.has(row.id) ||
      !Array.isArray(row.photos) ||
      !Number.isFinite(row.updatedAt) ||
      !Number.isFinite(row.createdAt)
    )
      throw new BackupFormatError('방문 기록 형식이 맞지 않아 가져오지 않았어요.');
    seen.add(row.id);
    const photos: Blob[] = [];
    for (const name of row.photos) {
      if (typeof name !== 'string' || !name.startsWith('photos/') || !files[name]?.length) {
        bad.push(String(name));
        continue;
      }
      const blob = new Blob([files[name] as Uint8Array<ArrayBuffer>], {
        type: MIME[name.split('.').pop()!] ?? '',
      });
      try {
        if (typeof createImageBitmap === 'function') (await createImageBitmap(blob)).close();
        else if (typeof Image !== 'undefined') {
          const src = URL.createObjectURL(blob);
          try {
            const img = new Image();
            img.src = src;
            await img.decode();
          } finally {
            URL.revokeObjectURL(src);
          }
        }
        photos.push(blob);
      } catch {
        bad.push(name);
      }
    }
    visits.push({ ...withoutSync(row), photos });
  }
  if (bad.length)
    throw new BackupFormatError(
      '사진 ' +
        bad.length +
        '개가 없거나 손상됐어요 (' +
        bad[0] +
        '). 기존 기록은 그대로예요. 원본 기기에서 다시 백업해 주세요.',
    );
  return visits;
}

export function importMessage(r: ImportResult) {
  const notes: string[] = [];
  const n = r.added + r.updated;
  if (n) notes.push('기록 ' + n + '개를 가져왔어요');
  const c = r.collection;
  if (c && (c.cards || c.favorites || c.winners))
    notes.push('카드 ' + c.cards + '장 · 찜 ' + c.favorites + '곳 · 우승 ' + c.winners + '곳 추가');
  if (r.profile === 'added') notes.push('프로필 복원');
  if (!notes.length) notes.push('새로 가져올 기록이 없어요');
  if (r.profile === 'kept') notes.push('기존 프로필 유지');
  return notes.join(' · ');
}

/**
 * 백업 가져오기: 이 앱의 zip(사진 포함) 또는 v0 JSON.
 * 지우지 않고 합친다 — 같은 기록은 더 최근에 고친 쪽을 남긴다
 */
export async function importBackup(db: PassportDB, bytes: Uint8Array): Promise<ImportResult> {
  // zip은 "PK"로 시작한다
  if (bytes[0] !== 0x50 || bytes[1] !== 0x4b) {
    const text = strFromU8(bytes);
    return { ...(await importV0Backup(db, text)), format: 'v0' };
  }
  let files: Record<string, Uint8Array>;
  let data: unknown;
  try {
    files = unzipSync(bytes);
    const manifest = files[MANIFEST];
    if (!manifest) throw new BackupFormatError('');
    data = JSON.parse(strFromU8(manifest));
  } catch {
    throw new BackupFormatError('백업 파일을 열 수 없어요');
  }
  if (!isBackupV2(data)) throw new BackupFormatError('Euro Passport 백업 파일이 아니에요');

  const visits = await unpackVisits(data, files);
  if (data.profile && (typeof data.profile.name !== 'string' || typeof data.profile.homeCityId !== 'string'))
    throw new BackupFormatError('프로필 형식이 맞지 않아요.');
  return db.transaction('rw', db.visits, db.settings, db.tombstones, async () => {
    const result: ImportResult = { ...(await restoreVisits(db, visits)), format: 'v1' };
    if (data.profile) {
      const current = await db.settings.get('profile');
      if (!current) {
        await db.settings.put({ key: 'profile', value: data.profile });
        result.profile = 'added';
      } else {
        const old = current.value as Profile;
        if (old.name !== data.profile.name || old.homeCityId !== data.profile.homeCityId)
          result.profile = 'kept';
      }
    }
    const progress = data.explore;
    if (progress) {
      const state = ((await db.settings.get('explore'))?.value as Game | undefined) ?? empty();
      result.collection = { cards: 0, favorites: 0, winners: 0 };
      for (const key of ['cards', 'favorites', 'winners'] as const) {
        const incoming = progress[key],
          before = state[key].length;
        if (Array.isArray(incoming))
          state[key] = [...new Set([...state[key], ...incoming.filter((id) => ids.includes(id))])];
        result.collection[key] = state[key].length - before;
      }
      state.revision++;
      await db.settings.put({ key: 'explore', value: state });
    }
    return result;
  });
}

/**
 * 모든 기록 삭제: 방문 기록(사진 포함)과 지도 캐시를 지운다.
 * 프로필(이름·홈 도시)은 남기고, v0 자동 이전 표시도 남겨 지운 기록이 v0에서 되살아나지 않게 한다
 */
export async function deleteAllData(db: PassportDB): Promise<void> {
  await db.transaction('rw', db.visits, db.lensCache, db.settings, db.tombstones, async () => {
    await removeVisits(db, await db.visits.toCollection().primaryKeys());
    await db.lensCache.clear();
    // 새로 시작하면 배지와 기념도 다시 알린다
    await db.settings.put({ key: 'badgesSeen', value: [] });
    await db.settings.delete('milestonesSeen');
    await db.settings.delete('explore');
    await db.settings.delete('friendPolls');
  });
}
