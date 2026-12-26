import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeSharpnessScore,
  rgbaToGrayscale,
  selectSharpestIndex,
} from './frameSharpness';

function makeFlat(w: number, h: number, value: number): Uint8Array {
  return new Uint8Array(w * h).fill(value);
}

function makeCheckerboard(w: number, h: number, low: number, high: number): Uint8Array {
  const buf = new Uint8Array(w * h);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      buf[y * w + x] = (x + y) % 2 === 0 ? low : high;
    }
  }
  return buf;
}

test('flat frame has zero sharpness score', () => {
  assert.equal(computeSharpnessScore(makeFlat(16, 16, 128), 16, 16), 0);
});

test('sharp high-contrast edges score dramatically higher than soft blurred transitions', () => {
  const sharp = makeCheckerboard(16, 16, 20, 235);
  const soft = makeCheckerboard(16, 16, 110, 145);
  const sharpScore = computeSharpnessScore(sharp, 16, 16);
  const softScore = computeSharpnessScore(soft, 16, 16);
  assert.ok(sharpScore > softScore * 20, `expected ${sharpScore} >> ${softScore}`);
});

test('rgbaToGrayscale applies BT.601 luminance weights accurately', () => {
  const rgba = new Uint8ClampedArray([255, 0, 0, 255, 0, 255, 0, 255, 0, 0, 255, 255]);
  const gray = rgbaToGrayscale(rgba, 3, 1);
  assert.equal(gray[0], 76);
  assert.equal(gray[1], 150);
  assert.equal(gray[2], 29);
});

test('selectSharpestIndex picks the highest-scoring frame index', () => {
  assert.equal(selectSharpestIndex([12.4, 88.2, 41.7]), 1);
  assert.equal(selectSharpestIndex([95.0, 40.0, 95.0]), 0);
  assert.equal(selectSharpestIndex([]), 0);
});

test('tiny buffers below 3x3 return 0 safely', () => {
  assert.equal(computeSharpnessScore(new Uint8Array([1, 2, 3, 4]), 2, 2), 0);
});
