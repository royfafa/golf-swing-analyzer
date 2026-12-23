import { test } from 'node:test';
import assert from 'node:assert/strict';
import { trendSeries, compareRecent, dailyAverages, niceTicks } from '../js/trend.js';

const DAY = 86400000, T0 = new Date(2026, 0, 5, 12).getTime();
const mk = (v, i, o = {}) => ({ id: `r${i}`, createdAt: T0 + i * DAY, view: 'face', tempo: { ratio: 3 }, items: [{ key: 'headLateral', value: v, lowConfidence: !!o.low }], outcome: o.club ? { club: o.club } : null });
const pts = (vals) => vals.map((value, i) => ({ t: i, value }));

test('시간순 정렬, 방향·클럽 필터, 신뢰도 낮은 값 제외', () => {
  const rows = [mk(1, 2, { club: '7i' }), mk(2, 0), mk(3, 1, { low: true }), { ...mk(4, 3), view: 'dtl' }];
  assert.deepEqual(trendSeries(rows, { view: 'face', key: 'headLateral' }).map((p) => p.value), [2, 1]);
  assert.deepEqual(trendSeries(rows, { view: 'face', key: 'headLateral', club: '7i' }).map((p) => p.value), [1]);
});

test('날짜별 평균', () => {
  const d = dailyAverages([{ t: T0, value: 2 }, { t: T0 + 1000, value: 4 }, { t: T0 + DAY, value: 9 }]);
  assert.deepEqual(d.map((x) => [x.count, x.avg]), [[2, 3], [1, 9]]);
});

test('최근 비교: 개선·악화·유지·흔들림 구분, 6개 미만은 판단 안 함', () => {
  const v = (a) => compareRecent(pts(a), 'headLateral')?.verdict;
  assert.equal(v([8, 7.5, 8, 4, 3.5, 4]), 'better');
  assert.equal(v([4, 3.5, 4, 8, 7.5, 8]), 'worse');
  assert.equal(v([1, -1, 0, 2, -2, 1]), 'keep');
  assert.equal(v([9, 1, 5, 8, 0, 6]), 'same');
  assert.equal(v([8, -8, 8, 4, -4, 4]), 'better', '+와 −가 섞여도 벗어난 정도로 판단');
  assert.equal(v([8, 8, 1, 1, 1]), undefined);
});

test('눈금은 범위 안에서 2~6개', () => {
  for (const [a, b] of [[-3.4, 3.4], [2.3, 3.7], [-40, 12], [0, 0.4]]) {
    const t = niceTicks(a, b);
    assert.ok(t.length >= 2 && t.length <= 6 && t[0] >= a - 1e-6 && t.at(-1) <= b + 1e-6, `${a}~${b}: ${t}`);
  }
});
