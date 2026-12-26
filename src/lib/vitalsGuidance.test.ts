import assert from 'node:assert/strict';
import test from 'node:test';
import {
  classifyVitals,
  computeBmi,
  deriveSensitivityFromVitals,
  validateVitalsInput,
  vitalsToFormRaw,
} from './vitalsGuidance.ts';

test('validateVitalsInput validates ranges and rejects systolic <= diastolic', () => {
  const raw = vitalsToFormRaw({
    hba1cPct: 6.2,
    bpSystolic: 80,
    bpDiastolic: 90,
    tshMiuL: 5.8,
    weightKg: 70,
    heightCm: 175,
    measuredAt: '2026-12-20',
  });
  const res = validateVitalsInput(raw);
  assert.equal(res.valid, false);
  assert.match(res.errors.bpSystolic ?? '', /higher than diastolic/i);
  assert.equal(res.errors.hba1cPct, undefined);
});

test('validateVitalsInput parses valid vitals and computes BMI accurately', () => {
  const raw = vitalsToFormRaw({
    hba1cPct: 6.1,
    fastingBloodSugarMgDl: 112,
    bpSystolic: 136,
    bpDiastolic: 86,
    totalCholesterolMgDl: 215,
    tshMiuL: 5.4,
    uricAcidMgDl: 7.4,
    weightKg: 72,
    heightCm: 170,
    measuredAt: '2026-12-20',
  });
  const res = validateVitalsInput(raw);
  assert.equal(res.valid, true);
  assert.equal(computeBmi(res.vitals), 24.9);
});

test('classifyVitals and deriveSensitivityFromVitals detect elevated readings', () => {
  const vitals = {
    hba1cPct: 6.6,
    fastingBloodSugarMgDl: 132,
    bpSystolic: 142,
    bpDiastolic: 92,
    ldlCholesterolMgDl: 145,
    tshMiuL: 6.1,
    uricAcidMgDl: 7.5,
  };
  const badges = classifyVitals(vitals);
  assert.equal(badges.find((b) => b.id === 'hba1c')?.status, 'high');
  assert.equal(badges.find((b) => b.id === 'bp')?.status, 'high');
  assert.equal(badges.find((b) => b.id === 'tsh')?.status, 'high');

  const flags = deriveSensitivityFromVitals(vitals);
  assert.equal(flags.elevatedSugar, true);
  assert.equal(flags.elevatedBp, true);
  assert.equal(flags.elevatedCholesterol, true);
  assert.equal(flags.thyroidWatch, true);
  assert.equal(flags.elevatedUricAcid, true);
});
