// 기록 백업 파일(JSON) 만들기·읽기·합치기. DOM을 쓰지 않아 Node에서도 테스트할 수 있다.
// 불러온 값은 화면에 HTML로 들어가므로, 허용한 항목만 형식을 확인해 받아들인다.

import { CLUB_LABEL } from './predict.js';
import { PHASES } from './phases.js';

export const BACKUP_APP = 'golf-swing-analyzer';
export const BACKUP_FORMAT = 1;
export const BACKUP_MAX_BYTES = 300 * 1024 * 1024;
const JPEG_PREFIX = 'data:image/jpeg;base64,';

async function blobToDataUrl(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return JPEG_PREFIX + btoa(s);
}

function dataUrlToBlob(url) {
  if (typeof url !== 'string' || !url.startsWith(JPEG_PREFIX)) return null;
  try {
    const s = atob(url.slice(JPEG_PREFIX.length));
    const bytes = Uint8Array.from(s, (c) => c.charCodeAt(0));
    if (bytes[0] !== 0xff || bytes[1] !== 0xd8) return null; // JPEG 시작 표시
    return new Blob([bytes], { type: 'image/jpeg' });
  } catch { return null; }
}

/** 백업 파일 만들기. 기록을 하나씩 직렬화해 큰 문자열을 한꺼번에 만들지 않는다. */
export async function buildBackup(records, settings = {}, now = Date.now()) {
  const head = {
    app: BACKUP_APP, format: BACKUP_FORMAT, exportedAt: now, count: records.length,
    settings: { heightCm: settings.heightCm ?? null, lastClub: settings.lastClub ?? null },
  };
  const parts = [`${JSON.stringify(head).slice(0, -1)},"records":[`];
  for (let i = 0; i < records.length; i++) {
    const snapshots = {};
    for (const k of PHASES) {
      const b = records[i].snapshots?.[k];
      if (b) snapshots[k] = await blobToDataUrl(b);
    }
    parts.push((i ? ',' : '') + JSON.stringify({ ...records[i], snapshots }));
  }
  parts.push(']}');
  return new Blob(parts, { type: 'application/json' });
}

export function backupFileName(now = Date.now()) {
  const d = new Date(now), p = (n) => String(n).padStart(2, '0');
  return `swing-backup-${d.getFullYear()}${p(d.getMonth() + 1)}${p(d.getDate())}-${p(d.getHours())}${p(d.getMinutes())}.json`;
}

const num = (v) => (typeof v === 'number' && Number.isFinite(v) ? v : null);
const text = (v, max = 500) => (typeof v === 'string' ? v.replace(/[<>]/g, '').slice(0, max) : '');
const oneOf = (v, list, fallback = null) => (list.includes(v) ? v : fallback);
const isObj = (v) => !!v && typeof v === 'object' && !Array.isArray(v);

/** 화면에 쓰지 않는 부가 정보(진단·보조선 등): 구조는 유지하고 문자열만 정리 */
function plain(v, depth = 0) {
  if (typeof v === 'boolean') return v;
  if (typeof v === 'number') return num(v);
  if (typeof v === 'string') return text(v);
  if (depth > 6 || !v || typeof v !== 'object') return null;
  if (Array.isArray(v)) return v.slice(0, 1000).map((x) => plain(x, depth + 1));
  return Object.fromEntries(Object.entries(v).filter(([k]) => /^\w{1,40}$/.test(k) && k !== '__proto__').map(([k, x]) => [k, plain(x, depth + 1)]));
}

const numbers = (o) => (isObj(o) ? Object.fromEntries(Object.entries(plain(o)).filter(([, v]) => num(v) !== null)) : {});

function cleanOutcome(o) {
  if (!isObj(o)) return null;
  const dist = num(o.distance);
  const out = {
    club: typeof o.club === 'string' && Object.hasOwn(CLUB_LABEL, o.club) ? o.club : null,
    distance: dist !== null && dist > 0 && dist <= 400 ? dist : null,
    start: oneOf(o.start, [-1, 0, 1]),
    curve: oneOf(o.curve, [-2, -1, 0, 1, 2]),
    contact: oneOf(o.contact, ['good', 'mishit'], 'good'),
  };
  return out.distance !== null || out.start !== null || out.curve !== null ? out : null;
}

/** 기록 하나를 검증한다. 필수 항목이 잘못되면 null */
export function cleanRecord(r) {
  if (!isObj(r) || typeof r.id !== 'string' || !/^[\w-]{1,64}$/.test(r.id)) return null;
  if (!['face', 'dtl'].includes(r.view) || !(num(r.createdAt) > 0) || r.createdAt > 8.64e15 || !isObj(r.tempo) || !Array.isArray(r.items)) return null;
  const snapshots = {};
  for (const k of PHASES) {
    const b = dataUrlToBlob(r.snapshots?.[k]);
    if (b) snapshots[k] = b;
  }
  const out = {
    ...plain({ ...r, snapshots: null, items: null, notes: null }),
    id: r.id,
    createdAt: r.createdAt,
    fileName: text(r.fileName),
    view: r.view,
    mode: oneOf(r.mode, ['normal', 'slowmo'], 'normal'),
    captureFps: num(r.captureFps),
    tempo: { ...numbers(r.tempo), ratioGrade: oneOf(r.tempo.ratioGrade, ['good', 'ok', 'warn'], 'ok') },
    items: r.items.slice(0, 50).filter((i) => isObj(i) && typeof i.key === 'string' && /^\w{1,40}$/.test(i.key) && num(i.value) !== null).map((i) => ({
      key: i.key, label: text(i.label, 80), value: i.value, unit: text(i.unit, 10),
      grade: oneOf(i.grade, ['good', 'ok', 'warn', 'info'], 'info'),
      detail: text(i.detail, 120), signed: !!i.signed, lowConfidence: !!i.lowConfidence, cm: num(i.cm),
    })),
    notes: Array.isArray(r.notes) ? r.notes.slice(0, 20).map((n) => text(n)) : [],
    snapshots,
    outcome: cleanOutcome(r.outcome),
  };
  // features가 없는 예전 기록은 없는 채로 둬야 화면에서 지표로 다시 만든다
  if (isObj(r.features)) out.features = numbers(r.features);
  else delete out.features;
  return out;
}

/**
 * 백업 파일 내용 읽기
 * @returns {{records:Array, invalid:number, settings:object, exportedAt:number|null}}
 */
export function parseBackup(str) {
  let data;
  try { data = JSON.parse(str); } catch { throw new Error('백업 파일을 읽을 수 없어요. 파일이 손상됐거나 다른 종류의 파일이에요.'); }
  if (!isObj(data) || data.app !== BACKUP_APP || !Array.isArray(data.records)) throw new Error('스윙 분석기 백업 파일이 아니에요.');
  if (!(data.format <= BACKUP_FORMAT)) throw new Error('더 새로운 버전에서 만든 백업이에요. 앱을 새로고침한 뒤 다시 시도해 주세요.');
  const records = data.records.map(cleanRecord).filter(Boolean);
  const s = isObj(data.settings) ? data.settings : {};
  return {
    records,
    invalid: data.records.length - records.length,
    settings: { heightCm: num(s.heightCm), lastClub: typeof s.lastClub === 'string' && Object.hasOwn(CLUB_LABEL, s.lastClub) ? s.lastClub : null },
    exportedAt: num(data.exportedAt),
  };
}

/**
 * 기존 기록과 합친다. 이미 있는 기록은 유지하고, 실제 결과가 비어 있을 때만 백업의 결과로 채운다.
 * @returns {{toSave:Array, added:number, filled:number, skipped:number}}
 */
export function mergeRecords(existing, incoming) {
  const byId = new Map(existing.map((r) => [r.id, r]));
  const seen = new Set();
  const out = { toSave: [], added: 0, filled: 0, skipped: 0 };
  for (const r of incoming) {
    if (seen.has(r.id)) { out.skipped++; continue; }
    seen.add(r.id);
    const cur = byId.get(r.id);
    if (!cur) { out.toSave.push(r); out.added++; }
    else if (!cur.outcome && r.outcome) { out.toSave.push({ ...cur, outcome: r.outcome }); out.filled++; }
    else out.skipped++;
  }
  return out;
}
