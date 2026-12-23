// 지표별 적정·보통 범위. metrics.js의 등급 기준과 같은 값이며, 두 값이 어긋나면 tests/coach.test.js가 실패한다.
// good: 적정 범위 [최소, 최대], ok: 보통 범위 [최소, 최대] (벗어나면 주의)

export const BANDS = {
  tempoRatio: { label: '템포 비율', unit: ' : 1', view: null, good: [2.5, 3.5], ok: [2, 4] },
  headLateral: { label: '머리 좌우 이동 (임팩트)', unit: '%', view: 'face', good: [-3, 3], ok: [-6, 6] },
  headLateralTop: { label: '머리 좌우 이동 (탑)', unit: '%', view: 'face', good: [-3, 3], ok: [-6, 6] },
  headVertical: { label: '머리 상하 이동 (최대)', unit: '%', view: 'face', good: [0, 2.5], ok: [0, 5] },
  hipSwayBack: { label: '골반 스웨이 (탑)', unit: '%', view: 'face', good: [-3, Infinity], ok: [-6, Infinity] },
  hipShiftImpact: { label: '골반 이동 (임팩트)', unit: '%', view: 'face', good: [-1.5, 8], ok: [-4, Infinity] },
  upperSwayBack: { label: '상체 스웨이 (탑)', unit: '%', view: 'face', good: [-4, Infinity], ok: [-8, Infinity] },
  spineTopChange: { label: '전경각 변화 (탑)', unit: '°', view: 'dtl', good: [-4, 4], ok: [-8, 8] },
  spineImpactChange: { label: '전경각 변화 (임팩트)', unit: '°', view: 'dtl', good: [-5, 5], ok: [-10, 10] },
};

/** 해당 촬영 방향에서 쓸 수 있는 지표 키 */
export const bandKeys = (view) => Object.keys(BANDS).filter((k) => !BANDS[k].view || BANDS[k].view === view);

/** 적정 범위를 벗어난 거리(범위 안이면 0) */
export function excess(key, value) {
  const [lo, hi] = BANDS[key].good;
  return value < lo ? lo - value : value > hi ? value - hi : 0;
}

/** 단위가 다른 지표끼리 비교할 수 있는 심각도: 0 = 적정, 1 = 보통과 주의의 경계 */
export function severity(key, value) {
  const { good, ok } = BANDS[key];
  const e = excess(key, value);
  if (!e) return 0;
  const width = value < good[0] ? good[0] - ok[0] : ok[1] - good[1];
  // 주의 경계가 없는 쪽(골반이 타깃 쪽으로 많이 이동)은 보통 등급까지만 나오게 한다
  if (!Number.isFinite(width)) return Math.min(0.9, e / 10);
  return width > 0 ? e / width : 1;
}

export function gradeOf(key, value) {
  const s = severity(key, value);
  return s === 0 ? 'good' : s <= 1 + 1e-9 ? 'ok' : 'warn';
}

/** 기록(또는 분석 결과)에서 지표 값을 꺼낸다. 없으면 null */
export function metricOf(rec, key) {
  if (key === 'tempoRatio') {
    const v = rec.tempo?.ratio;
    return Number.isFinite(v) ? { value: v, detail: '', lowConfidence: false } : null;
  }
  const it = rec.items?.find((i) => i.key === key);
  return it && Number.isFinite(it.value) ? { value: it.value, detail: it.detail || '', lowConfidence: !!it.lowConfidence } : null;
}
