import test from 'node:test';
import assert from 'node:assert/strict';
import {
  computeFingerCurl,
  computeHandToBoxDistance,
  HandFoodInteractionMachine,
} from './interactionStateMachine';
import {
  DetectedFoodObject,
  NormalizedBoundingBox,
  NormalizedLandmark,
  TrackedHand,
} from './interactionTypes';

/**
 * Helper to synthesize realistic geometric 21-landmark poses purely for deterministic unit tests.
 * Never used inside runtime app code.
 */
function makePose(cx: number, cy: number, curlMode: 'open' | 'grasping'): TrackedHand {
  const spread = curlMode === 'open' ? 0.04 : 0.015;
  const fingerReach = curlMode === 'open' ? 0.1 : 0.036;
  const pipReach = 0.06;

  const lm: NormalizedLandmark[] = Array.from({ length: 21 }, () => ({ x: cx, y: cy, z: 0 }));
  // Wrist
  lm[0] = { x: cx, y: cy + 0.06, z: 0 };
  // Thumb
  lm[1] = { x: cx - 0.025, y: cy + 0.035, z: 0 };
  lm[2] = { x: cx - 0.04, y: cy + 0.015, z: 0 };
  lm[3] = { x: cx - (curlMode === 'open' ? 0.06 : 0.025), y: cy, z: 0 };
  lm[4] = { x: cx - (curlMode === 'open' ? 0.08 : 0.012), y: cy - (curlMode === 'open' ? 0.01 : 0.005), z: 0 };

  const xOffsets = [-0.03, -0.01, 0.01, 0.03];
  const bases = [5, 9, 13, 17];
  bases.forEach((base, idx) => {
    const bx = cx + xOffsets[idx] * (spread / 0.03);
    lm[base] = { x: bx, y: cy + 0.01, z: 0 }; // MCP
    lm[base + 1] = { x: bx, y: cy + 0.06 - pipReach, z: 0 }; // PIP
    lm[base + 2] = { x: bx, y: cy + 0.06 - (pipReach + (curlMode === 'open' ? 0.02 : -0.01)), z: 0 }; // DIP
    lm[base + 3] = { x: bx, y: cy + 0.06 - fingerReach, z: 0 }; // TIP
  });

  return {
    handIndex: 0,
    handedness: 'Right',
    confidence: 0.94,
    landmarks: lm,
    wrist: lm[0],
    fingertips: [lm[4], lm[8], lm[12], lm[16], lm[20]],
  };
}

function makeFood(id: string, label: string, box: NormalizedBoundingBox, timestampMs: number): DetectedFoodObject {
  return {
    id,
    rawLabel: label.toLowerCase(),
    displayLabel: label,
    category: label.toLowerCase().includes('apple') ? 'fruit' : 'chocolate_bar',
    box,
    confidence: 0.91,
    timestampMs,
    sourceModel: 'unit-test-detector',
  };
}

test('finger curl distinguishes open hand from grasping posture', () => {
  const open = makePose(0.5, 0.5, 'open');
  const grasping = makePose(0.5, 0.5, 'grasping');
  assert.ok(computeFingerCurl(open.landmarks) < 0.35);
  assert.ok(computeFingerCurl(grasping.landmarks) > 0.55);
});

test('Scenario 1: Looking at chocolate without touching stays IDLE', () => {
  const machine = new HandFoodInteractionMachine();
  const chocolate = makeFood('choc-1', 'Chocolate Bar', { x: 0.45, y: 0.45, width: 0.14, height: 0.1 }, 0);
  for (let i = 0; i < 6; i++) {
    const metrics = machine.update({ timestampMs: i * 100, hands: [], foods: [{ ...chocolate, timestampMs: i * 100 }] });
    assert.equal(metrics.state, 'IDLE');
    assert.equal(metrics.shouldTriggerAlert, false);
  }
});

test('Scenario 2: Moving hand near chocolate reaches HAND_NEAR_PRODUCT without alerting', () => {
  const machine = new HandFoodInteractionMachine();
  const box = { x: 0.5, y: 0.5, width: 0.12, height: 0.1 };
  let last = machine.update({ timestampMs: 0, hands: [makePose(0.2, 0.5, 'open')], foods: [makeFood('choc-1', 'Chocolate Bar', box, 0)] });
  last = machine.update({ timestampMs: 100, hands: [makePose(0.35, 0.5, 'open')], foods: [makeFood('choc-1', 'Chocolate Bar', box, 100)] });
  assert.equal(last.state, 'HAND_APPROACHING');
  assert.equal(last.shouldTriggerAlert, false);

  last = machine.update({ timestampMs: 200, hands: [makePose(0.41, 0.54, 'open')], foods: [makeFood('choc-1', 'Chocolate Bar', box, 200)] });
  last = machine.update({ timestampMs: 300, hands: [makePose(0.41, 0.54, 'open')], foods: [makeFood('choc-1', 'Chocolate Bar', box, 300)] });
  assert.equal(last.state, 'HAND_NEAR_PRODUCT');
  assert.equal(last.shouldTriggerAlert, false);
});

test('Scenario 3: Touching chocolate with open hand does not trigger alert', () => {
  const machine = new HandFoodInteractionMachine();
  const box = { x: 0.44, y: 0.45, width: 0.14, height: 0.1 };
  for (let i = 0; i < 6; i++) {
    const metrics = machine.update({
      timestampMs: i * 100,
      hands: [makePose(0.51, 0.5, 'open')],
      foods: [makeFood('choc-1', 'Chocolate Bar', box, i * 100)],
    });
    assert.equal(metrics.shouldTriggerAlert, false);
    if (i >= 1) {
      assert.equal(metrics.state, 'HAND_TOUCHING_PRODUCT');
    }
  }
});

test('Scenario 4: Sustained grasping posture reaches HAND_GRASPING_PRODUCT before lift', () => {
  const machine = new HandFoodInteractionMachine();
  const box = { x: 0.44, y: 0.45, width: 0.14, height: 0.1 };
  let lastState = 'IDLE';
  for (let i = 0; i < 5; i++) {
    const metrics = machine.update({
      timestampMs: i * 100,
      hands: [makePose(0.51, 0.48, 'grasping')],
      foods: [makeFood('choc-1', 'Chocolate Bar', box, i * 100)],
    });
    lastState = metrics.state;
    assert.equal(metrics.shouldTriggerAlert, false);
  }
  assert.equal(lastState, 'HAND_GRASPING_PRODUCT');
});

test('Scenario 5 & 6: Picking up chocolate triggers ONE alert, cooldown prevents repeat, putting back resets', () => {
  const machine = new HandFoodInteractionMachine({ cooldownMs: 5000, releaseFramesRequired: 3 });
  let triggerCount = 0;
  let lastTimeToTrigger: number | null = null;

  // Approach & sustained grasp + lift
  for (let i = 0; i < 12; i++) {
    const liftY = i >= 4 ? (i - 3) * 0.018 : 0;
    const box = { x: 0.44, y: 0.55 - liftY, width: 0.14, height: 0.1 };
    const hand = makePose(0.51, 0.58 - liftY, 'grasping');
    const metrics = machine.update({
      timestampMs: i * 100,
      hands: [hand],
      foods: [makeFood('choc-1', 'Chocolate Bar', box, i * 100)],
    });
    if (metrics.shouldTriggerAlert) {
      triggerCount += 1;
      lastTimeToTrigger = metrics.timeToTriggerMs;
      assert.equal(metrics.state, 'ALERT_TRIGGERED');
    }
  }

  assert.equal(triggerCount, 1);
  assert.ok(lastTimeToTrigger !== null && lastTimeToTrigger > 0);

  // Putting chocolate back and moving hand away resets state to IDLE
  const restingBox = { x: 0.44, y: 0.55, width: 0.14, height: 0.1 };
  for (let i = 12; i < 16; i++) {
    const metrics = machine.update({
      timestampMs: i * 100,
      hands: [makePose(0.1, 0.1, 'open')],
      foods: [makeFood('choc-1', 'Chocolate Bar', restingBox, i * 100)],
    });
    assert.equal(metrics.shouldTriggerAlert, false);
    if (i === 15) {
      assert.equal(metrics.state, 'IDLE');
      assert.equal(metrics.graspLocked, false);
    }
  }
});

test('Scenario 7: Picking up an apple triggers alert on apple target', () => {
  const machine = new HandFoodInteractionMachine();
  let alertedProduct: string | null = null;

  for (let i = 0; i < 10; i++) {
    const liftY = i >= 4 ? (i - 3) * 0.02 : 0;
    const appleBox = { x: 0.3, y: 0.6 - liftY, width: 0.12, height: 0.12 };
    const hand = makePose(0.36, 0.63 - liftY, 'grasping');
    const metrics = machine.update({
      timestampMs: i * 100,
      hands: [hand],
      foods: [makeFood('apple-1', 'Apple', appleBox, i * 100)],
    });
    if (metrics.shouldTriggerAlert) {
      alertedProduct = metrics.targetProduct?.displayLabel ?? null;
    }
  }
  assert.equal(alertedProduct, 'Apple');
});

test('Scenario 8: Multiple products near each other lock onto the grasped product without jitter', () => {
  const machine = new HandFoodInteractionMachine();
  const chocolateBox = { x: 0.42, y: 0.55, width: 0.12, height: 0.1 };
  const bottleBox = { x: 0.55, y: 0.55, width: 0.12, height: 0.18 };

  const handNearChoc = makePose(0.47, 0.58, 'grasping');
  assert.ok(
    computeHandToBoxDistance(handNearChoc, chocolateBox) <=
      computeHandToBoxDistance(handNearChoc, bottleBox),
  );

  for (let i = 0; i < 6; i++) {
    const metrics = machine.update({
      timestampMs: i * 100,
      hands: [handNearChoc],
      foods: [
        makeFood('choc-1', 'Chocolate Bar', chocolateBox, i * 100),
        makeFood('bottle-1', 'Soft Drink Bottle', bottleBox, i * 100),
      ],
    });
    assert.equal(metrics.targetProduct?.id, 'choc-1');
  }
});

test('Pause mode prevents state changes and alerts, manual override emits alert', () => {
  const machine = new HandFoodInteractionMachine();
  const apple = makeFood('apple-1', 'Apple', { x: 0.4, y: 0.4, width: 0.12, height: 0.12 }, 0);
  machine.setPaused(true);
  const paused = machine.update({ timestampMs: 100, hands: [makePose(0.46, 0.44, 'grasping')], foods: [apple] });
  assert.equal(paused.shouldTriggerAlert, false);
  assert.equal(paused.paused, true);

  const override = machine.manualOverride(200, apple);
  assert.equal(override.shouldTriggerAlert, true);
  assert.equal(override.state, 'ALERT_TRIGGERED');
});

test('Sustained steady hold on fruit triggers alert even without box displacement', () => {
  const machine = new HandFoodInteractionMachine();
  const fruitBox = { x: 0.4, y: 0.45, width: 0.14, height: 0.14 };
  let triggerCount = 0;
  let triggerReason: string | null = null;

  for (let i = 0; i < 12; i++) {
    const metrics = machine.update({
      timestampMs: i * 100,
      hands: [makePose(0.47, 0.5, 'grasping')],
      foods: [makeFood('fruit-1', 'Fruit candidate (coarse: apple)', fruitBox, i * 100)],
    });
    if (metrics.shouldTriggerAlert) {
      triggerCount += 1;
      triggerReason = metrics.triggerReason;
    }
  }

  assert.equal(triggerCount, 1);
  assert.ok(triggerReason && triggerReason.includes('Sustained hold grasp'));
});

test('Eco frame cadence (~280ms) triggers sustained hold within ~1 second instead of 3+ seconds', () => {
  const machine = new HandFoodInteractionMachine();
  const fruitBox = { x: 0.4, y: 0.45, width: 0.14, height: 0.14 };
  let triggerAtMs: number | null = null;

  for (let i = 0; i < 6; i++) {
    const ts = i * 280;
    const metrics = machine.update({
      timestampMs: ts,
      hands: [makePose(0.47, 0.5, 'grasping')],
      foods: [makeFood('fruit-1', 'Fruit candidate (coarse: apple)', fruitBox, ts)],
    });
    if (metrics.shouldTriggerAlert && triggerAtMs === null) {
      triggerAtMs = ts;
    }
  }

  assert.ok(triggerAtMs !== null && triggerAtMs <= 1400, `Expected trigger <=1400ms, got ${triggerAtMs}`);
});

test('Sustained hand hold >=1200ms triggers even when 2D curl looks flat (fingers hidden behind fruit)', () => {
  const machine = new HandFoodInteractionMachine();
  const fruitBox = { x: 0.4, y: 0.42, width: 0.2, height: 0.2 };
  let triggerReason: string | null = null;

  // Brief 500ms touch must NOT alert (matches Scenario 3).
  for (let i = 0; i < 6; i++) {
    const metrics = machine.update({
      timestampMs: i * 100,
      hands: [makePose(0.5, 0.5, 'open')],
      foods: [makeFood('fruit-1', 'Fruit candidate (coarse: apple)', fruitBox, i * 100)],
    });
    assert.equal(metrics.shouldTriggerAlert, false);
  }

  // Continuing to hold steady past 1200ms DOES trigger intentional hold alert.
  for (let i = 6; i <= 16; i++) {
    const ts = i * 100;
    const metrics = machine.update({
      timestampMs: ts,
      hands: [makePose(0.5, 0.5, 'open')],
      foods: [makeFood('fruit-1', 'Fruit candidate (coarse: apple)', fruitBox, ts)],
    });
    if (metrics.shouldTriggerAlert) {
      triggerReason = metrics.triggerReason;
    }
  }

  assert.ok(triggerReason && triggerReason.includes('Sustained hand hold'));
});
