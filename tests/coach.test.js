import { test } from 'node:test';
import assert from 'node:assert/strict';
import { BANDS, gradeOf, bandKeys } from '../js/bands.js';
import { pickFocus, repeatedFocus, drillFor } from '../js/coach.js';
import { computeMetrics, computeTempo } from '../js/metrics.js';
import { makeSamples, TRUTH } from './synth.js';

const item = (key, value, extra = {}) => ({ key, value, ...extra });
const rec = (ratio, items, extra = {}) => ({ tempo: { ratio }, items, ...extra });

test('적정 범위가 metrics.js 등급과 일치', () => {
  const seen = {};
  const check = (it) => {
    if (!BANDS[it.key]) return;
    const v = it.key === 'headVertical' ? Math.abs(it.value) : it.value;
    assert.equal(gradeOf(it.key, v), it.grade, `${it.key} ${v}`);
    (seen[it.key] ||= new Set()).add(it.grade);
  };
  for (let d = -0.13; d <= 0.13; d += 0.0021) {
    // 탑과 임팩트 무렵에만 상체·골반을 옮겨 모든 등급을 만든다
    const samples = makeSamples({ mutate: (lm, tr) => {
      if (tr < 0.9) return;
      for (const i of [0, 11, 12, 23, 24]) lm[i] = { ...lm[i], x: lm[i].x + d };
      lm[0] = { ...lm[0], y: lm[0].y + d / 2 };
    } });
    computeMetrics(samples, TRUTH, { view: 'face', aspect: 0.5625, timeScale: 1 }).items.forEach(check);
    const lean = makeSamples({ mutate: (lm, tr) => {
      const dx = 0.15 + (tr < 0.9 ? 0 : d);
      for (const i of [0, 11, 12]) lm[i] = { ...lm[i], x: lm[i].x + dx };
    } });
    computeMetrics(lean, TRUTH, { view: 'dtl', aspect: 0.5625, timeScale: 1 }).items.forEach(check);
  }
  for (let r = 1.55; r < 5; r += 0.1) {
    assert.equal(gradeOf('tempoRatio', r), computeTempo({ address: 0, top: r, impact: r + 1 }, 1).ratioGrade, `템포 ${r}`);
  }
  for (const k of [...bandKeys('face'), ...bandKeys('dtl')]) {
    if (k === 'tempoRatio') continue;
    assert.ok(seen[k]?.size >= 2, `${k} 등급이 다양하게 나와야 비교가 의미 있음`);
  }
});

test('가장 많이 벗어난 항목 하나를 고름', () => {
  const f = pickFocus(rec(3, [item('headLateral', -4), item('hipSwayBack', -12)]), 'face');
  assert.equal(f.key, 'hipSwayBack');
});

test('신뢰도 낮은 항목은 고르지 않고, 쓸 지표가 없으면 좋다고 하지 않음', () => {
  assert.equal(pickFocus(rec(3, [item('spineImpactChange', -20, { lowConfidence: true })]), 'dtl').status, 'unknown');
  assert.equal(pickFocus(rec(3, [item('headLateral', 1)]), 'face').status, 'good');
});

test('벗어난 방향에 따라 연습이 달라짐', () => {
  assert.notEqual(drillFor('tempoRatio', 1.8), drillFor('tempoRatio', 4.5));
  assert.notEqual(drillFor('headVertical', 6, '위로'), drillFor('headVertical', 6, '아래로'));
  for (const k of Object.keys(BANDS)) for (const v of [-20, 20]) assert.ok(drillFor(k, v)?.drill, k);
});

test('반복 과제: 최근 5번 중 절반을 넘고 같은 방향일 때만', () => {
  const mk = (vals) => vals.map((v, i) => rec(3, [item('headLateral', v)], { createdAt: i + 1 }));
  assert.equal(repeatedFocus(mk([-7, -8, 0, -9, 1]), 'face').count, 3);
  assert.equal(repeatedFocus(mk([-7, 8, 0, 7, -7]), 'face'), null);
  assert.equal(repeatedFocus(mk([-7, -7]), 'face'), null);
});
