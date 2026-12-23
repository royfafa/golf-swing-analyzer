import { test } from 'node:test';
import assert from 'node:assert/strict';
import { buildBackup, parseBackup, mergeRecords, backupFileName } from '../js/backup.js';

const jpg = () => new Blob([new Uint8Array([0xff, 0xd8, 1, 2, 3, 0xff, 0xd9])], { type: 'image/jpeg' });
const record = (id, extra = {}) => ({
  id, createdAt: 1767600000000, appVersion: 1, fileName: 'a.mp4', view: 'face', mode: 'normal', fileFps: 60, captureFps: null,
  resolvedType: 'realtime', heightCm: 175, timeScale: 1, trim: { start: 0, end: 3 }, phases: { address: 0.5, top: 1.3, impact: 1.6, finish: 2.2 },
  editedPhases: { impact: true }, tempo: { ratio: 3, ratioGrade: 'good', backSec: 0.8, downSec: 0.27, totalSec: 1.07 },
  items: [{ key: 'headLateral', label: '머리', value: 2.5, unit: '%', grade: 'good', detail: '타깃 쪽', signed: true, lowConfidence: false, cm: 4.4 }],
  notes: ['"신뢰도 낮음" 참고'], snapshots: { impact: jpg() }, guides: null, features: { headLateral: 2.5 },
  outcome: { club: '7i', distance: 145, start: 0, curve: -1, contact: 'good' }, diag: { model: 'full', vfr: false }, ...extra,
});
const file = (records, extra = {}) => JSON.stringify({ app: 'golf-swing-analyzer', format: 1, records, ...extra });

test('내보내고 불러오면 내용과 사진이 그대로', async () => {
  const src = [record('a'), record('b', { outcome: null })];
  const back = parseBackup(await (await buildBackup(src, { heightCm: 175, lastClub: '7i' })).text());
  assert.equal(back.invalid, 0);
  assert.deepEqual(back.settings, { heightCm: 175, lastClub: '7i' });
  for (let i = 0; i < 2; i++) {
    const { snapshots: s1, ...a } = src[i], { snapshots: s2, ...b } = back.records[i];
    assert.deepEqual(b, a);
    assert.deepEqual(new Uint8Array(await s2.impact.arrayBuffer()), new Uint8Array(await s1.impact.arrayBuffer()));
  }
});

test('features가 없는 예전 기록은 없는 채로 유지', () => {
  const r = record('old'); delete r.features; r.snapshots = {};
  assert.equal('features' in parseBackup(file([r])).records[0], false);
});

test('다른 파일·손상된 파일·새 형식은 거부', () => {
  assert.throws(() => parseBackup('{oops'), /읽을 수 없/);
  assert.throws(() => parseBackup('{"records":[]}'), /백업 파일이 아니/);
  assert.throws(() => parseBackup(file([], { format: 2 })), /새로운 버전/);
});

test('HTML·잘못된 값이 들어 있어도 안전하게 정리', () => {
  const bad = record('x', { captureFps: '<img src=x>', outcome: { club: 'constructor', distance: '1', start: 9, curve: 0 }, snapshots: { top: 'javascript:alert(1)' } });
  bad.items[0].label = '<img src=x onerror=alert(1)>';
  bad.items.push({ key: 'n', value: '<b>' });
  const res = parseBackup(file([bad, record('"><script>'), { id: 'y' }, null]));
  assert.equal(res.invalid, 3);
  const r = res.records[0];
  assert.ok(!/[<>]/.test(JSON.stringify(r)));
  assert.equal(r.captureFps, null);
  assert.equal(r.items.length, 1);
  assert.deepEqual(r.outcome, { club: null, distance: null, start: null, curve: 0, contact: 'good' });
  assert.deepEqual(r.snapshots, {});
});

test('합치기: 기존 기록은 유지하고 빈 결과만 채움', () => {
  const cur = [{ id: 'a', outcome: { distance: 1 } }, { id: 'b', outcome: null, mine: 1 }];
  const m = mergeRecords(cur, [{ id: 'a', outcome: { distance: 9 } }, { id: 'b', outcome: { distance: 2 } }, { id: 'c' }, { id: 'c' }]);
  assert.deepEqual([m.added, m.filled, m.skipped], [1, 1, 2]);
  assert.deepEqual(m.toSave, [{ id: 'b', outcome: { distance: 2 }, mine: 1 }, { id: 'c' }]);
});

test('파일 이름', () => assert.equal(backupFileName(new Date(2026, 0, 5, 9, 7).getTime()), 'swing-backup-20260105-0907.json'));
