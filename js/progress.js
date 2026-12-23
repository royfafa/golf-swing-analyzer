// 기록 탭의 변화 추이 그래프·반복 과제, 결과 화면의 "오늘 고칠 것" 화면 조각

import { BANDS, bandKeys, gradeOf } from './bands.js';
import { trendSeries, dailyAverages, compareRecent, niceTicks, filterRecords, dayKey } from './trend.js';
import { pickFocus, repeatedFocus } from './coach.js';
import { CLUB_LABEL } from './predict.js';

const MAX_POINTS = 60;
const GRADE = { good: '적정', ok: '보통', warn: '주의' };
const val = (key, v) => {
  const s = v.toFixed(1);
  return `${BANDS[key].good[0] < 0 && Number(s) > 0 ? '+' : ''}${s}${BANDS[key].unit}`;
};
const drillHTML = (d) => `<p class="focus-title">${d.title}</p><p class="focus-text">${d.why}</p><p class="focus-text"><b>연습</b> ${d.drill}</p>`;

/** 결과 화면: 이번 스윙에서 가장 먼저 고칠 것 */
export function focusHTML(result, view) {
  const f = pickFocus(result, view);
  if (f.status === 'unknown') return '';
  if (f.status === 'good') return '<div class="focus-box is-good"><b class="focus-kicker">오늘 고칠 것</b><p class="focus-title">크게 벗어난 항목이 없어요</p><p class="focus-text">지금 느낌을 유지하며 같은 방향에서 몇 번 더 찍어 꾸준한지 확인해 보세요.</p></div>';
  return `<div class="focus-box"><b class="focus-kicker">오늘 고칠 것 한 가지</b>${drillHTML(f.drill)}<p class="hint">근거: ${BANDS[f.key].label} ${val(f.key, f.value)}. 스윙 한 번의 측정값이라 2~3번 더 찍어 반복되는지 확인하세요. 통증이 있으면 연습을 멈추세요.</p></div>`;
}

function chartSVG(key, pts, width) {
  const H = 190, L = 38, R = 14, T = 14, B = 26;
  const [lo, hi] = BANDS[key].good;
  const vals = [...pts.map((p) => p.value), ...[lo, hi].filter(Number.isFinite)];
  let min = Math.min(...vals), max = Math.max(...vals);
  const pad = (max - min || 1) * 0.12;
  min -= pad; max += pad;
  const x = (i) => (pts.length === 1 ? (L + width - R) / 2 : L + (i / (pts.length - 1)) * (width - L - R));
  const y = (v) => T + ((max - v) / (max - min)) * (H - T - B);
  const bt = y(Math.min(hi, max)), bb = y(Math.max(lo, min));
  const ticks = niceTicks(min, max);
  const short = (t) => dayKey(t).slice(5);
  // 날짜가 바뀌는 곳에 세로선을 긋고, 겹치지 않을 때만 날짜를 적는다
  const dense = new Set(pts.map((p) => dayKey(p.t))).size > pts.length / 2; // 하루 한두 번뿐이면 구분선 생략
  let days = '', lastX = -99;
  pts.forEach((p, i) => {
    if (i && dayKey(p.t) === dayKey(pts[i - 1].t)) return;
    const gx = i ? (x(i) + x(i - 1)) / 2 : x(0);
    if (i && !dense) days += `<line class="tr-day" x1="${gx}" x2="${gx}" y1="${T}" y2="${H - B}"/>`;
    const tx = Math.min(x(i), width - R - 14);
    if (tx - lastX > 44) { days += `<text x="${tx}" y="${H - 8}" text-anchor="middle">${short(p.t)}</text>`; lastX = tx; }
  });
  const r = pts.length > 30 ? 2.5 : 4;
  const svg = `<svg class="tr-svg" width="${width}" height="${H}" viewBox="0 0 ${width} ${H}" role="img" aria-label="${BANDS[key].label} 변화 그래프, 스윙 ${pts.length}개">
    <rect class="tr-band" x="${L}" width="${width - L - R}" y="${bt}" height="${Math.max(0, bb - bt)}"/>
    ${ticks.map((t) => `<line class="tr-grid" x1="${L}" x2="${width - R}" y1="${y(t)}" y2="${y(t)}"/><text x="${L - 6}" y="${y(t) + 4}" text-anchor="end">${t}</text>`).join('')}
    ${days}
    <polyline class="tr-line" points="${pts.map((p, i) => `${x(i)},${y(p.value)}`).join(' ')}"/>
    ${pts.map((p, i) => `<circle class="tr-dot" cx="${x(i)}" cy="${y(p.value)}" r="${r}"/>`).join('')}
    <line class="tr-cursor" y1="${T}" y2="${H - B}" visibility="hidden"/><circle class="tr-focus" r="6" visibility="hidden"/>
  </svg>`;
  return { svg, x, y };
}

const VERDICT = {
  better: '적정 범위에 가까워졌어요', worse: '적정 범위에서 멀어졌어요',
  same: '뚜렷한 변화는 없어요', keep: '적정 범위를 유지하고 있어요',
};

/** 기록 탭의 추이 카드 */
export function createTrendView(root) {
  const st = { view: null, club: '', key: 'tempoRatio' };
  let records = [];

  function render() {
    root.hidden = !records.length;
    if (!records.length) return;
    if (!records.some((r) => r.view === st.view)) st.view = records[0].view; // 최신 기록의 촬영 방향
    if (!bandKeys(st.view).includes(st.key)) st.key = 'tempoRatio';
    const inView = filterRecords(records, { view: st.view });
    const clubs = [...new Set(inView.map((r) => r.outcome?.club).filter(Boolean))];
    if (st.club && !clubs.includes(st.club)) st.club = '';
    const all = trendSeries(records, st);
    const pts = all.slice(-MAX_POINTS);
    const cmp = compareRecent(all, st.key);
    const rep = repeatedFocus(filterRecords(records, st), st.view);
    const band = BANDS[st.key].good;
    const bandText = !Number.isFinite(band[1]) ? `${band[0]}${BANDS[st.key].unit} 이상` : `${band[0]} ~ ${band[1]}${BANDS[st.key].unit}`;

    root.innerHTML = `
      <h2>변화 추이</h2>
      <div class="seg" data-tr="view" role="group" aria-label="촬영 방향">
        ${[['face', '정면'], ['dtl', '후방']].map(([v, l]) => `<button type="button" data-value="${v}" aria-pressed="${v === st.view}" class="${v === st.view ? 'is-on' : ''}" ${records.some((r) => r.view === v) ? '' : 'disabled'}>${l}</button>`).join('')}
      </div>
      <div class="tr-filters">
        <select data-tr="key" aria-label="지표">${bandKeys(st.view).map((k) => `<option value="${k}" ${k === st.key ? 'selected' : ''}>${BANDS[k].label}</option>`).join('')}</select>
        <select data-tr="club" aria-label="클럽"><option value="">모든 클럽</option>${clubs.map((c) => `<option value="${c}" ${c === st.club ? 'selected' : ''}>${CLUB_LABEL[c] || c}</option>`).join('')}</select>
      </div>
      ${cmp ? `<p class="tr-summary"><b>${VERDICT[cmp.verdict]}</b><br><span class="muted-inline">최근 ${cmp.n}번 평균 ${val(st.key, cmp.recent)} · 그 전 ${cmp.n}번 평균 ${val(st.key, cmp.before)}</span></p>` : ''}
      <div class="tr-chart" tabindex="0" aria-label="좌우 화살표로 스윙을 하나씩 볼 수 있어요"></div>
      <p class="tr-readout" aria-live="polite"></p>
      ${pts.length ? `<p class="hint"><span class="tr-key"></span>적정 범위 ${bandText}${all.length > pts.length ? ` · 최근 ${MAX_POINTS}번만 표시` : ''}${cmp ? '' : ` · 비교는 6번부터 (지금 ${all.length}번)`}</p>
      <details class="fold"><summary>날짜별 평균</summary><table class="tr-table"><thead><tr><th>날짜</th><th>스윙</th><th>평균</th></tr></thead><tbody>
        ${dailyAverages(all).reverse().map((d) => `<tr><td>${d.day}</td><td>${d.count}번</td><td>${val(st.key, d.avg)}</td></tr>`).join('')}</tbody></table></details>` : ''}
      ${rep ? `<div class="focus-box"><b class="focus-kicker">최근 ${rep.total}번 중 ${rep.count}번 반복된 과제</b>${drillHTML(rep.drill)}<p class="hint">근거: ${BANDS[rep.key].label}. 통증이 있으면 연습을 멈추세요.</p></div>` : ''}`;

    root.querySelectorAll('[data-tr="view"] button').forEach((b) => b.addEventListener('click', () => { st.view = b.dataset.value; render(); }));
    root.querySelectorAll('select[data-tr]').forEach((s) => s.addEventListener('change', () => {
      st[s.dataset.tr] = s.value;
      render();
      root.querySelector(`select[data-tr="${s.dataset.tr}"]`).focus({ preventScroll: true });
    }));

    const box = root.querySelector('.tr-chart'), out = root.querySelector('.tr-readout');
    if (!pts.length) { box.innerHTML = '<p class="empty">이 조건에 맞는 기록이 없어요.</p>'; box.removeAttribute('tabindex'); return; }
    const { svg, x, y } = chartSVG(st.key, pts, Math.max(240, box.clientWidth || 320));
    box.innerHTML = svg;
    let idx = pts.length - 1;
    const select = (i) => {
      idx = Math.max(0, Math.min(pts.length - 1, i));
      const p = pts[idx], cur = box.querySelector('.tr-cursor'), dot = box.querySelector('.tr-focus');
      cur.setAttribute('x1', x(idx)); cur.setAttribute('x2', x(idx)); cur.setAttribute('visibility', 'visible');
      dot.setAttribute('cx', x(idx)); dot.setAttribute('cy', y(p.value)); dot.setAttribute('visibility', 'visible');
      const g = gradeOf(st.key, p.value);
      out.innerHTML = `${dayKey(p.t)}${p.club ? ` · ${CLUB_LABEL[p.club] || ''}` : ''} · <b>${val(st.key, p.value)}</b> <span class="badge ${g}">${GRADE[g]}</span>`;
    };
    const near = (e) => {
      const px = e.clientX - box.querySelector('svg').getBoundingClientRect().left;
      let b = 0;
      pts.forEach((_, i) => { if (Math.abs(x(i) - px) < Math.abs(x(b) - px)) b = i; });
      select(b);
    };
    box.addEventListener('pointerdown', near);
    box.addEventListener('pointermove', near);
    box.addEventListener('keydown', (e) => {
      const d = { ArrowLeft: -1, ArrowRight: 1 }[e.key];
      if (d) { e.preventDefault(); select(idx + d); }
    });
    select(idx);
  }

  let w = 0;
  new ResizeObserver(() => { if (root.clientWidth && w && root.clientWidth !== w) render(); w = root.clientWidth || w; }).observe(root);
  return { update(rows) { records = rows; render(); } };
}
