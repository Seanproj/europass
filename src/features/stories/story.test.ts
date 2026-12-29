import { describe, it, expect } from 'vitest';
import { empty } from '../explore/game';
import { historyStops, summary, suggestions } from './story';
import { attachSound } from './video';
describe('여행 영상', () => {
  it('방문 여부와 상관없이 선택한 도시와 우승 도시부터 찜을 중복 없이 추천한다', () => {
    const g = {
      ...empty(),
      favorites: ['pt-lisbon', 'fr-paris', 'deleted'],
      cup: { round: ['fr-paris'], theme: 0, next: [], picks: 7 },
    };
    expect(suggestions(g, 'gb-london').slice(0, 3)).toEqual(['gb-london', 'fr-paris', 'pt-lisbon']);
    expect(suggestions(g)).not.toContain('deleted');
  });
  it('방문 순서로 직선거리를 합산하고 연도와 재방문을 구분하며 메모와 사진은 제외한다', () => {
    const rows = ['gb-london', 'fr-paris', 'ch-zermatt', 'fr-paris'].map((cityId, i) => ({
      cityId,
      date: ['2025-04-19', '2025-04-12', '2025-09-11', '2026-01-03'][i]!,
      note: '비공개',
      photos: [],
      id: String(i),
      createdAt: i,
      updatedAt: i,
    }));
    const stops = historyStops(rows, '2025');
    expect(summary(stops)).toEqual({ km: 1183, countries: 3, cities: 3 });
    expect(summary(historyStops(rows)).cities).toBe(3);
    expect(summary(historyStops(rows, '2026')).km).toBe(0);
    expect(JSON.stringify(stops)).not.toContain('비공개');
  });
  it('잘못된 AAC 패킷을 거부한다', () => {
    expect(() => attachSound({ addAudioChunk() {}, addAudioTrack() {} }, new Uint8Array(8))).toThrow();
  });
});
