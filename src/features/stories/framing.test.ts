import { it, expect } from 'vitest';
import { defaultFrame, photoRect } from './framing';

it.each([
  [6000, 4000],
  [400, 2600],
  [1440, 1440],
])('전체 보기에서 %i × %i 사진의 네 변이 살아 있다', (w, h) => {
  const frame = defaultFrame(w, h);
  expect(frame.fit).toBe(true);
  const rect = photoRect(w, h, frame, 1);
  expect(rect.left).toBeGreaterThanOrEqual(-1e-6);
  expect(rect.top).toBeGreaterThanOrEqual(92);
  expect(rect.top + rect.height).toBeLessThanOrEqual(1188.001);
  expect(rect.width / rect.height).toBeCloseTo(w / h);
});
it('가로 사진을 채워도 선택한 쪽의 끝은 화면에 남는다', () => {
  const frame = { fit: false, x: 0, y: 0.5 };
  for (const t of [0, 0.5, 1]) {
    expect(photoRect(2400, 1200, frame, t).left).toBeCloseTo(0);
    const right = photoRect(2400, 1200, { ...frame, x: 1 }, t);
    expect(right.left + right.width).toBeCloseTo(720);
  }
});
it('세로 사진은 아래쪽에 초점을 맞출 수 있다', () => {
  const rect = photoRect(600, 1800, { fit: false, x: 0.5, y: 1 }, 1);
  expect(rect.top + rect.height).toBeCloseTo(1188);
});
