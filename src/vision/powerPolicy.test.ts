import assert from 'node:assert/strict';
import { describe, it } from 'node:test';
import {
  computeAdaptiveTickDelay,
  computeMeanAbsDiff,
  evaluateActivityGate,
  POWER_PROFILES,
} from './powerPolicy.ts';

describe('powerPolicy', () => {
  it('defaults Eco profile to lower power limits than Balanced', () => {
    const eco = POWER_PROFILES.eco;
    const balanced = POWER_PROFILES.balanced;

    assert.equal(eco.handDelegate, 'CPU');
    assert.ok(eco.cameraWidth < balanced.cameraWidth);
    assert.ok(eco.cameraMaxFps < balanced.cameraMaxFps);
    assert.ok(eco.handTickMs > balanced.handTickMs);
    assert.ok(eco.foodIntervalIdleMs > balanced.foodIntervalIdleMs);
    assert.ok(eco.autoSleepMs < balanced.autoSleepMs);
  });

  it('computes mean absolute pixel diff accurately and wakes on first frame', () => {
    const a = new Uint8Array([100, 100, 100, 100]);
    const b = new Uint8Array([100, 104, 96, 100]);
    assert.equal(computeMeanAbsDiff(null, a), 255);
    assert.equal(computeMeanAbsDiff(a, a), 0);
    assert.equal(computeMeanAbsDiff(a, b), 2);
  });

  it('sleeps ML when scene is static past awakeHoldMs and wakes on motion', () => {
    const profile = POWER_PROFILES.eco;

    // Static scene just after awakeHoldMs -> sleeping, no auto-sleep yet
    const idleResult = evaluateActivityGate({
      nowMs: 10_000,
      lastActivityMs: 2_000,
      motionScore: 0.8,
      hasHand: false,
      hasTargetOrFood: false,
      profile,
    });
    assert.equal(idleResult.awake, false);
    assert.equal(idleResult.shouldAutoSleep, false);
    assert.equal(idleResult.recommendedDelayMs, profile.idleTickMs);

    // Motion crosses threshold -> wakes immediately
    const wakeResult = evaluateActivityGate({
      nowMs: 11_000,
      lastActivityMs: 2_000,
      motionScore: 8.2,
      hasHand: false,
      hasTargetOrFood: false,
      profile,
    });
    assert.equal(wakeResult.awake, true);
    assert.equal(wakeResult.nextLastActivityMs, 11_000);
    assert.equal(wakeResult.recommendedDelayMs, profile.handTickMs);
  });

  it('stays awake while a hand is present and auto-sleeps camera after inactivity limit', () => {
    const profile = POWER_PROFILES.eco;

    const handPresent = evaluateActivityGate({
      nowMs: 80_000,
      lastActivityMs: 0,
      motionScore: 0,
      hasHand: true,
      hasTargetOrFood: false,
      profile,
    });
    assert.equal(handPresent.awake, true);
    assert.equal(handPresent.shouldAutoSleep, false);

    const timedOut = evaluateActivityGate({
      nowMs: 125_000,
      lastActivityMs: 0,
      motionScore: 0.5,
      hasHand: false,
      hasTargetOrFood: false,
      profile,
    });
    assert.equal(timedOut.awake, false);
    assert.equal(timedOut.shouldAutoSleep, true);
  });

  it('caps CPU/GPU duty cycle with adaptive delay', () => {
    const eco = POWER_PROFILES.eco;
    assert.equal(computeAdaptiveTickDelay(20, eco.handTickMs, eco), eco.handTickMs);
    assert.equal(computeAdaptiveTickDelay(200, eco.handTickMs, eco), 300);
    assert.equal(computeAdaptiveTickDelay(1000, eco.handTickMs, eco), eco.maxAdaptiveDelayMs);
  });
});
