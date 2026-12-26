import { HealthVitals } from '../types/health';

export interface VitalsValidationErrors {
  hba1cPct?: string;
  fastingBloodSugarMgDl?: string;
  postMealBloodSugarMgDl?: string;
  bpSystolic?: string;
  bpDiastolic?: string;
  totalCholesterolMgDl?: string;
  ldlCholesterolMgDl?: string;
  tshMiuL?: string;
  uricAcidMgDl?: string;
  weightKg?: string;
  heightCm?: string;
}

export interface VitalsFormRaw {
  hba1cPct: string;
  fastingBloodSugarMgDl: string;
  postMealBloodSugarMgDl: string;
  bpSystolic: string;
  bpDiastolic: string;
  totalCholesterolMgDl: string;
  ldlCholesterolMgDl: string;
  tshMiuL: string;
  uricAcidMgDl: string;
  weightKg: string;
  heightCm: string;
  measuredAt: string;
}

export function vitalsToFormRaw(vitals?: HealthVitals | null): VitalsFormRaw {
  const numStr = (v?: number | null) =>
    typeof v === 'number' && Number.isFinite(v) ? String(v) : '';
  return {
    hba1cPct: numStr(vitals?.hba1cPct),
    fastingBloodSugarMgDl: numStr(vitals?.fastingBloodSugarMgDl),
    postMealBloodSugarMgDl: numStr(vitals?.postMealBloodSugarMgDl),
    bpSystolic: numStr(vitals?.bpSystolic),
    bpDiastolic: numStr(vitals?.bpDiastolic),
    totalCholesterolMgDl: numStr(vitals?.totalCholesterolMgDl),
    ldlCholesterolMgDl: numStr(vitals?.ldlCholesterolMgDl),
    tshMiuL: numStr(vitals?.tshMiuL),
    uricAcidMgDl: numStr(vitals?.uricAcidMgDl),
    weightKg: numStr(vitals?.weightKg),
    heightCm: numStr(vitals?.heightCm),
    measuredAt: typeof vitals?.measuredAt === 'string' ? vitals.measuredAt : '',
  };
}

function parseOptionalNumber(
  raw: string,
  min: number,
  max: number,
  label: string,
): { value: number | null; error?: string } {
  const trimmed = raw.trim();
  if (!trimmed) return { value: null };
  const n = Number(trimmed);
  if (!Number.isFinite(n) || n < min || n > max) {
    return { value: null, error: `${label} should be between ${min} and ${max}.` };
  }
  return { value: Math.round(n * 100) / 100 };
}

export function validateVitalsInput(raw: VitalsFormRaw): {
  valid: boolean;
  errors: VitalsValidationErrors;
  vitals: HealthVitals;
} {
  const errors: VitalsValidationErrors = {};
  const check = (
    key: keyof VitalsValidationErrors,
    min: number,
    max: number,
    label: string,
  ): number | null => {
    const res = parseOptionalNumber(raw[key], min, max, label);
    if (res.error) errors[key] = res.error;
    return res.value;
  };

  const hba1cPct = check('hba1cPct', 3, 20, 'HbA1c');
  const fastingBloodSugarMgDl = check('fastingBloodSugarMgDl', 40, 600, 'Fasting sugar');
  const postMealBloodSugarMgDl = check('postMealBloodSugarMgDl', 40, 600, 'Post-meal sugar');
  const bpSystolic = check('bpSystolic', 60, 260, 'Systolic BP');
  const bpDiastolic = check('bpDiastolic', 35, 160, 'Diastolic BP');
  const totalCholesterolMgDl = check('totalCholesterolMgDl', 50, 600, 'Total cholesterol');
  const ldlCholesterolMgDl = check('ldlCholesterolMgDl', 20, 400, 'LDL cholesterol');
  const tshMiuL = check('tshMiuL', 0.01, 100, 'TSH');
  const uricAcidMgDl = check('uricAcidMgDl', 1, 20, 'Uric acid');
  const weightKg = check('weightKg', 15, 300, 'Weight');
  const heightCm = check('heightCm', 50, 250, 'Height');

  if (bpSystolic !== null && bpDiastolic !== null && bpSystolic <= bpDiastolic) {
    errors.bpSystolic = 'Systolic BP must be higher than diastolic BP.';
  }

  const measuredAt = /^\d{4}-\d{2}-\d{2}$/.test(raw.measuredAt.trim())
    ? raw.measuredAt.trim()
    : null;

  return {
    valid: Object.keys(errors).length === 0,
    errors,
    vitals: {
      hba1cPct,
      fastingBloodSugarMgDl,
      postMealBloodSugarMgDl,
      bpSystolic,
      bpDiastolic,
      totalCholesterolMgDl,
      ldlCholesterolMgDl,
      tshMiuL,
      uricAcidMgDl,
      weightKg,
      heightCm,
      measuredAt,
    },
  };
}

export interface VitalBadge {
  id: string;
  label: string;
  valueText: string;
  status: 'normal' | 'elevated' | 'high' | 'low';
  statusLabel: string;
}

export function computeBmi(vitals?: HealthVitals | null): number | null {
  if (!vitals?.weightKg || !vitals?.heightCm || vitals.heightCm <= 0) return null;
  const hM = vitals.heightCm / 100;
  const bmi = vitals.weightKg / (hM * hM);
  return Number.isFinite(bmi) ? Math.round(bmi * 10) / 10 : null;
}

export function hasAnyVitalValue(vitals?: HealthVitals | null): boolean {
  if (!vitals) return false;
  return Boolean(
    vitals.hba1cPct != null ||
      vitals.fastingBloodSugarMgDl != null ||
      vitals.postMealBloodSugarMgDl != null ||
      vitals.bpSystolic != null ||
      vitals.bpDiastolic != null ||
      vitals.totalCholesterolMgDl != null ||
      vitals.ldlCholesterolMgDl != null ||
      vitals.tshMiuL != null ||
      vitals.uricAcidMgDl != null ||
      vitals.weightKg != null ||
      vitals.heightCm != null,
  );
}

/**
 * Classifies recorded readings into plain-language awareness ranges (not medical diagnoses).
 */
export function classifyVitals(vitals?: HealthVitals | null): VitalBadge[] {
  if (!vitals) return [];
  const badges: VitalBadge[] = [];

  if (typeof vitals.hba1cPct === 'number') {
    const v = vitals.hba1cPct;
    const status = v >= 6.5 ? 'high' : v >= 5.7 ? 'elevated' : 'normal';
    badges.push({
      id: 'hba1c',
      label: 'HbA1c',
      valueText: `${v.toFixed(1)}%`,
      status,
      statusLabel: v >= 6.5 ? 'High range' : v >= 5.7 ? 'Elevated' : 'Typical range',
    });
  }

  if (typeof vitals.fastingBloodSugarMgDl === 'number') {
    const v = vitals.fastingBloodSugarMgDl;
    const status = v < 70 ? 'low' : v >= 126 ? 'high' : v >= 100 ? 'elevated' : 'normal';
    badges.push({
      id: 'fbs',
      label: 'Fasting sugar',
      valueText: `${Math.round(v)} mg/dL`,
      status,
      statusLabel:
        v < 70 ? 'Low reading' : v >= 126 ? 'High range' : v >= 100 ? 'Elevated' : 'Typical range',
    });
  }

  if (typeof vitals.postMealBloodSugarMgDl === 'number') {
    const v = vitals.postMealBloodSugarMgDl;
    const status = v < 70 ? 'low' : v >= 200 ? 'high' : v >= 140 ? 'elevated' : 'normal';
    badges.push({
      id: 'ppbs',
      label: 'Post-meal sugar',
      valueText: `${Math.round(v)} mg/dL`,
      status,
      statusLabel:
        v < 70 ? 'Low reading' : v >= 200 ? 'High range' : v >= 140 ? 'Elevated' : 'Typical range',
    });
  }

  if (typeof vitals.bpSystolic === 'number' && typeof vitals.bpDiastolic === 'number') {
    const s = Math.round(vitals.bpSystolic);
    const d = Math.round(vitals.bpDiastolic);
    const status =
      s < 90 || d < 60 ? 'low' : s >= 140 || d >= 90 ? 'high' : s >= 130 || d >= 80 ? 'elevated' : 'normal';
    badges.push({
      id: 'bp',
      label: 'Blood pressure',
      valueText: `${s}/${d} mmHg`,
      status,
      statusLabel:
        status === 'low'
          ? 'Low reading'
          : status === 'high'
            ? 'High range'
            : status === 'elevated'
              ? 'Elevated'
              : 'Typical range',
    });
  }

  if (typeof vitals.totalCholesterolMgDl === 'number') {
    const v = vitals.totalCholesterolMgDl;
    const status = v >= 240 ? 'high' : v >= 200 ? 'elevated' : 'normal';
    badges.push({
      id: 'total-chol',
      label: 'Total cholesterol',
      valueText: `${Math.round(v)} mg/dL`,
      status,
      statusLabel: v >= 240 ? 'High range' : v >= 200 ? 'Borderline' : 'Typical range',
    });
  }

  if (typeof vitals.ldlCholesterolMgDl === 'number') {
    const v = vitals.ldlCholesterolMgDl;
    const status = v >= 160 ? 'high' : v >= 130 ? 'elevated' : 'normal';
    badges.push({
      id: 'ldl',
      label: 'LDL cholesterol',
      valueText: `${Math.round(v)} mg/dL`,
      status,
      statusLabel: v >= 160 ? 'High range' : v >= 130 ? 'Borderline' : 'Typical range',
    });
  }

  if (typeof vitals.tshMiuL === 'number') {
    const v = vitals.tshMiuL;
    const status = v > 4.5 ? 'high' : v < 0.4 ? 'low' : 'normal';
    badges.push({
      id: 'tsh',
      label: 'Thyroid TSH',
      valueText: `${v.toFixed(2)} mIU/L`,
      status,
      statusLabel: v > 4.5 ? 'Above typical' : v < 0.4 ? 'Below typical' : 'Typical range',
    });
  }

  if (typeof vitals.uricAcidMgDl === 'number') {
    const v = vitals.uricAcidMgDl;
    const status = v >= 7.0 ? 'high' : v >= 6.0 ? 'elevated' : 'normal';
    badges.push({
      id: 'uric-acid',
      label: 'Uric acid',
      valueText: `${v.toFixed(1)} mg/dL`,
      status,
      statusLabel: v >= 7.0 ? 'High range' : v >= 6.0 ? 'Borderline' : 'Typical range',
    });
  }

  const bmi = computeBmi(vitals);
  if (bmi !== null) {
    const status = bmi < 18.5 ? 'low' : bmi >= 30 ? 'high' : bmi >= 25 ? 'elevated' : 'normal';
    badges.push({
      id: 'bmi',
      label: 'BMI',
      valueText: `${bmi.toFixed(1)}`,
      status,
      statusLabel:
        bmi < 18.5 ? 'Underweight' : bmi >= 30 ? 'Obese range' : bmi >= 25 ? 'Overweight' : 'Typical range',
    });
  }

  return badges;
}

export interface VitalsSensitivityFlags {
  elevatedSugar: boolean;
  sugarReason: string | null;
  elevatedBp: boolean;
  bpReason: string | null;
  elevatedCholesterol: boolean;
  cholesterolReason: string | null;
  thyroidWatch: boolean;
  thyroidReason: string | null;
  elevatedUricAcid: boolean;
  uricAcidReason: string | null;
}

/**
 * Derives automatic food-scan sensitivity flags directly from recorded health readings,
 * so elevated HbA1c / sugar / BP / cholesterol / TSH tighten guidance automatically.
 */
export function deriveSensitivityFromVitals(vitals?: HealthVitals | null): VitalsSensitivityFlags {
  const flags: VitalsSensitivityFlags = {
    elevatedSugar: false,
    sugarReason: null,
    elevatedBp: false,
    bpReason: null,
    elevatedCholesterol: false,
    cholesterolReason: null,
    thyroidWatch: false,
    thyroidReason: null,
    elevatedUricAcid: false,
    uricAcidReason: null,
  };
  if (!vitals) return flags;

  const sugarNotes: string[] = [];
  if (typeof vitals.hba1cPct === 'number' && vitals.hba1cPct >= 5.7) {
    sugarNotes.push(`HbA1c ${vitals.hba1cPct.toFixed(1)}%`);
  }
  if (typeof vitals.fastingBloodSugarMgDl === 'number' && vitals.fastingBloodSugarMgDl >= 100) {
    sugarNotes.push(`fasting sugar ${Math.round(vitals.fastingBloodSugarMgDl)} mg/dL`);
  }
  if (typeof vitals.postMealBloodSugarMgDl === 'number' && vitals.postMealBloodSugarMgDl >= 140) {
    sugarNotes.push(`post-meal sugar ${Math.round(vitals.postMealBloodSugarMgDl)} mg/dL`);
  }
  if (sugarNotes.length > 0) {
    flags.elevatedSugar = true;
    flags.sugarReason = `your recorded ${sugarNotes.join(', ')}`;
  }

  if (
    (typeof vitals.bpSystolic === 'number' && vitals.bpSystolic >= 130) ||
    (typeof vitals.bpDiastolic === 'number' && vitals.bpDiastolic >= 80)
  ) {
    flags.elevatedBp = true;
    const bpText =
      typeof vitals.bpSystolic === 'number' && typeof vitals.bpDiastolic === 'number'
        ? `${Math.round(vitals.bpSystolic)}/${Math.round(vitals.bpDiastolic)} mmHg`
        : typeof vitals.bpSystolic === 'number'
          ? `systolic ${Math.round(vitals.bpSystolic)} mmHg`
          : `diastolic ${Math.round(vitals.bpDiastolic!)} mmHg`;
    flags.bpReason = `your recorded BP of ${bpText}`;
  }

  const cholNotes: string[] = [];
  if (typeof vitals.totalCholesterolMgDl === 'number' && vitals.totalCholesterolMgDl >= 200) {
    cholNotes.push(`total cholesterol ${Math.round(vitals.totalCholesterolMgDl)} mg/dL`);
  }
  if (typeof vitals.ldlCholesterolMgDl === 'number' && vitals.ldlCholesterolMgDl >= 130) {
    cholNotes.push(`LDL ${Math.round(vitals.ldlCholesterolMgDl)} mg/dL`);
  }
  if (cholNotes.length > 0) {
    flags.elevatedCholesterol = true;
    flags.cholesterolReason = `your recorded ${cholNotes.join(', ')}`;
  }

  if (typeof vitals.tshMiuL === 'number' && (vitals.tshMiuL > 4.5 || vitals.tshMiuL < 0.4)) {
    flags.thyroidWatch = true;
    flags.thyroidReason = `your recorded TSH of ${vitals.tshMiuL.toFixed(2)} mIU/L`;
  }

  if (typeof vitals.uricAcidMgDl === 'number' && vitals.uricAcidMgDl >= 7.0) {
    flags.elevatedUricAcid = true;
    flags.uricAcidReason = `your recorded uric acid of ${vitals.uricAcidMgDl.toFixed(1)} mg/dL`;
  }

  return flags;
}
