import test from 'node:test';
import assert from 'node:assert/strict';
import { normRotation, rotatedSize } from '../js/rotate.js';

test('회전 각도 정규화', () => {
  assert.equal(normRotation(0), 0);
  assert.equal(normRotation(450), 90);
  assert.equal(normRotation(-90), 270);
  assert.equal(normRotation(undefined), 0);
});

test('90/270°는 가로세로가 바뀌고 180°는 그대로', () => {
  assert.deepEqual(rotatedSize(1920, 1080, 90), { w: 1080, h: 1920 });
  assert.deepEqual(rotatedSize(1920, 1080, 270), { w: 1080, h: 1920 });
  assert.deepEqual(rotatedSize(1920, 1080, 180), { w: 1920, h: 1080 });
});
