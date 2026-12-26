import assert from 'node:assert/strict';
import test from 'node:test';
import {
  CLOSE_UP_HOLD_MS,
  computeCaptureProgress,
  GRASP_HOLD_MS,
  TOUCH_HOLD_MS,
} from './captureProgress.ts';

test('returns 0% idle when no food or hand is visible', () => {
  const state = computeCaptureProgress({
    interactionState: 'IDLE',
    targetLabel: null,
    foodCount: 0,
    handCount: 0,
    topFoodConfidence: null,
    topFoodArea: 0,
    focusElapsedMs: 0,
    graspLocked: false,
    cooldownRemainingMs: 0,
  });

  assert.equal(state.percent, 0);
  assert.equal(state.phase, 'idle');
  assert.equal(state.hintKey, 'show_food');
});

test('shows gentle low progress when a food is spotted far away or low confidence', () => {
  const state = computeCaptureProgress({
    interactionState: 'IDLE',
    targetLabel: 'apple',
    foodCount: 1,
    handCount: 0,
    topFoodConfidence: 0.5,
    topFoodArea: 0.04,
    focusElapsedMs: 0,
    graspLocked: false,
    cooldownRemainingMs: 0,
  });

  assert.ok(state.percent >= 8 && state.percent <= 18, `Expected low %, got ${state.percent}`);
  assert.equal(state.phase, 'detected');
  assert.equal(state.hintKey, 'hold_closer');
});

test('progresses smoothly from ~35% to 100% during close-up fruit hold', () => {
  const early = computeCaptureProgress({
    interactionState: 'IDLE',
    targetLabel: 'apple',
    foodCount: 1,
    handCount: 0,
    topFoodConfidence: 0.9,
    topFoodArea: 0.25,
    focusElapsedMs: Math.round(CLOSE_UP_HOLD_MS * 0.21),
    graspLocked: false,
    cooldownRemainingMs: 0,
  });
  assert.ok(early.percent >= 30 && early.percent <= 42, `Expected ~35%, got ${early.percent}`);
  assert.equal(early.phase, 'capturing');
  assert.equal(early.hintKey, 'hold_steady');

  const late = computeCaptureProgress({
    interactionState: 'IDLE',
    targetLabel: 'apple',
    foodCount: 1,
    handCount: 0,
    topFoodConfidence: 0.9,
    topFoodArea: 0.25,
    focusElapsedMs: Math.round(CLOSE_UP_HOLD_MS * 0.8),
    graspLocked: false,
    cooldownRemainingMs: 0,
  });
  assert.ok(late.percent >= 78 && late.percent < 100, `Expected 78–99%, got ${late.percent}`);
  assert.equal(late.hintKey, 'almost_done');

  const complete = computeCaptureProgress({
    interactionState: 'IDLE',
    targetLabel: 'apple',
    foodCount: 1,
    handCount: 0,
    topFoodConfidence: 0.9,
    topFoodArea: 0.25,
    focusElapsedMs: CLOSE_UP_HOLD_MS,
    graspLocked: false,
    cooldownRemainingMs: 0,
  });
  assert.equal(complete.percent, 100);
  assert.equal(complete.phase, 'captured');
});

test('advances monotonically across hand-to-food grasp states', () => {
  const base = {
    targetLabel: 'guava',
    foodCount: 1,
    handCount: 1,
    topFoodConfidence: 0.85,
    topFoodArea: 0.2,
    focusElapsedMs: 0,
    graspLocked: false,
    cooldownRemainingMs: 0,
  };

  const pApproach = computeCaptureProgress({ ...base, interactionState: 'HAND_APPROACHING' }).percent;
  const pNear = computeCaptureProgress({ ...base, interactionState: 'HAND_NEAR_PRODUCT' }).percent;
  const pTouchMid = computeCaptureProgress({
    ...base,
    interactionState: 'HAND_TOUCHING_PRODUCT',
    stateHoldMs: TOUCH_HOLD_MS * 0.5,
  }).percent;
  const pGraspMid = computeCaptureProgress({
    ...base,
    interactionState: 'HAND_GRASPING_PRODUCT',
    stateHoldMs: GRASP_HOLD_MS * 0.5,
  }).percent;
  const pPickup = computeCaptureProgress({ ...base, interactionState: 'PRODUCT_PICKED_UP' }).percent;
  const pAlert = computeCaptureProgress({ ...base, interactionState: 'ALERT_TRIGGERED' }).percent;

  assert.ok(pApproach < pNear, `${pApproach} should be < ${pNear}`);
  assert.ok(pNear < pTouchMid, `${pNear} should be < ${pTouchMid}`);
  assert.ok(pTouchMid < pGraspMid, `${pTouchMid} should be < ${pGraspMid}`);
  assert.ok(pGraspMid < pPickup, `${pGraspMid} should be < ${pPickup}`);
  assert.ok(pPickup < pAlert, `${pPickup} should be < ${pAlert}`);
  assert.equal(pAlert, 100);
});

test('prioritizes analyzing, speaking, retry, and ready-next states cleanly', () => {
  const base = {
    interactionState: 'IDLE' as const,
    targetLabel: 'mango',
    foodCount: 1,
    handCount: 0,
    topFoodConfidence: 0.85,
    topFoodArea: 0.2,
    focusElapsedMs: 300,
    graspLocked: false,
    cooldownRemainingMs: 0,
  };

  const analyzing = computeCaptureProgress({ ...base, analyzing: true });
  assert.equal(analyzing.percent, 100);
  assert.equal(analyzing.phase, 'analyzing');

  const speaking = computeCaptureProgress({ ...base, speaking: true });
  assert.equal(speaking.percent, 100);
  assert.equal(speaking.phase, 'speaking');

  const retry = computeCaptureProgress({ ...base, hasError: true });
  assert.equal(retry.percent, 0);
  assert.equal(retry.phase, 'retry');

  const readyNext = computeCaptureProgress({ ...base, graspLocked: true, cooldownRemainingMs: 4000 });
  assert.equal(readyNext.percent, 100);
  assert.equal(readyNext.phase, 'ready_next');
  assert.equal(readyNext.hintKey, 'swap_item');
});

test('progresses smoothly to 100% for wrapped items held in hand without COCO-SSD box', () => {
  const base = {
    interactionState: 'IDLE' as const,
    targetLabel: null,
    foodCount: 0,
    handCount: 1,
    topFoodConfidence: null,
    topFoodArea: 0,
    focusElapsedMs: 0,
    graspLocked: false,
    cooldownRemainingMs: 0,
  };

  const mid = computeCaptureProgress({ ...base, handHoldElapsedMs: 375 });
  assert.ok(mid.percent >= 55 && mid.percent <= 65, `Expected ~60%, got ${mid.percent}`);
  assert.equal(mid.phase, 'capturing');
  assert.equal(mid.hintKey, 'hold_steady');

  const done = computeCaptureProgress({ ...base, handHoldElapsedMs: 800 });
  assert.equal(done.percent, 100);
  assert.equal(done.phase, 'captured');
});

test('progresses smoothly to 100% when any packaged cover is held steady in frame', () => {
  const base = {
    interactionState: 'IDLE' as const,
    targetLabel: null,
    foodCount: 0,
    handCount: 0,
    topFoodConfidence: null,
    topFoodArea: 0,
    focusElapsedMs: 0,
    graspLocked: false,
    cooldownRemainingMs: 0,
  };

  const mid = computeCaptureProgress({ ...base, steadySceneElapsedMs: 800 });
  assert.ok(mid.percent >= 78 && mid.percent < 100, `Expected 78–99%, got ${mid.percent}`);
  assert.equal(mid.hintKey, 'almost_done');

  const done = computeCaptureProgress({ ...base, steadySceneElapsedMs: 1000 });
  assert.equal(done.percent, 100);
  assert.equal(done.phase, 'captured');
});

