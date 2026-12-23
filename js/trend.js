// 저장된 기록에서 지표의 변화 추이를 계산한다. (순수 함수)

import { BANDS, metricOf, excess } from './bands.js';

export const dayKey = (ms) => {
  const d = new Date(ms);
  return `${d.getFullYear()}.${d.getMonth() + 1}.${d.getDate()}`;
};

export const filterRecords = (records, { view, club = '' }) =>
  records.filter((r) => r.view === view && (!club || r.outcome?.club === club));

/** 오래된 순서의 점 목록. 인식 신뢰도가 낮은 값은 제외한다. */
export function trendSeries(records, { view, club = '', key }) {
  return filterRecords(records, { view, club })
    .map((r) => ({ r, m: metricOf(r, key) }))
    .filter(({ m }) => m && !m.lowConfidence)
    .map(({ r, m }) => ({ id: r.id, t: r.createdAt, value: m.value, club: r.outcome?.club || null }))
    .sort((a, b) => a.t - b.t);
}

const mean = (a) => a.reduce((s, v) => s + v, 0) / a.length;
const variance = (a) => { const m = mean(a); return a.length > 1 ? a.reduce((s, v) => s + (v - m) ** 2, 0) / (a.length - 1) : 0; };

/** 날짜별 평균(오래된 순) */
export function dailyAverages(points) {
  const days = new Map();
  for (const p of points) {
    const k = dayKey(p.t);
    if (!days.has(k)) days.set(k, []);
    days.get(k).push(p.value);
  }
  return [...days].map(([day, v]) => ({ day, count: v.length, avg: mean(v) }));
}

/**
 * 최근 묶음과 직전 묶음 비교. 스윙마다 생기는 흔들림보다 작은 차이는 변화로 보지 않는다.
 * @returns {null|{n:number, recent:number, before:number, verdict:'better'|'worse'|'same'|'keep'}}
 */
export function compareRecent(points, key) {
  const n = Math.min(5, Math.floor(points.length / 2));
  if (n < 3) return null;
  const a = points.slice(-n).map((p) => p.value);
  const b = points.slice(-2 * n, -n).map((p) => p.value);
  // 평균끼리 비교하면 +와 −가 상쇄되므로 스윙마다 벗어난 정도를 구해 비교한다
  const ea = a.map((v) => excess(key, v)), eb = b.map((v) => excess(key, v));
  const diff = mean(ea) - mean(eb);
  const noise = 1.5 * Math.sqrt((variance(ea) + variance(eb)) / n);
  const [lo, hi] = BANDS[key].good;
  const floor = (Number.isFinite(hi - lo) ? hi - lo : 6) * 0.05;
  let verdict = 'same';
  if (mean(ea) === 0 && mean(eb) === 0) verdict = 'keep';
  else if (Math.abs(diff) > Math.max(noise, floor)) verdict = diff < 0 ? 'better' : 'worse';
  return { n, recent: mean(a), before: mean(b), verdict };
}

/** 보기 좋은 눈금(3~6개) */
export function niceTicks(min, max) {
  const span = max - min || 1;
  const raw = span / 4;
  const mag = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * mag).find((s) => s >= raw);
  const out = [];
  for (let i = Math.ceil(min / step - 1e-9); i * step <= max + 1e-9; i++) out.push(+(i * step).toFixed(6));
  return out;
}
