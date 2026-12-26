export type PowerMode = 'eco' | 'balanced';

export interface PowerProfile {
  mode: PowerMode;
  label: string;
  cameraWidth: number;
  cameraHeight: number;
  cameraIdealFps: number;
  cameraMaxFps: number;
  handDelegate: 'CPU' | 'GPU';
  /** Target minimum ms between hand-tracking ticks while actively awake. */
  handTickMs: number;
  /** Minimum ms between tiny 32x18 motion-probe checks while scene is static (sleeping). */
  idleTickMs: number;
  /** Multiplier on step duration to cap CPU/GPU duty cycle and prevent overheating. */
  adaptiveDutyMultiplier: number;
  maxAdaptiveDelayMs: number;
  /** Minimum ms between COCO-SSD food detector runs while a hand is visible. */
  foodIntervalHandPresentMs: number;
  /** Minimum ms between COCO-SSD food detector runs while awake with no hand. */
  foodIntervalIdleMs: number;
  /** Minimum ms between overlay UI state syncs. */
  uiSyncIntervalMs: number;
  /** Mean absolute grayscale pixel delta (0..255) required to wake ML inference from idle. */
  motionWakeThreshold: number;
  /** Keep ML awake this long after the last detected motion, hand, or food box. */
  awakeHoldMs: number;
  /** Stop camera hardware completely after this much inactivity to protect battery. */
  autoSleepMs: number;
  /** Grace period keeping a food track alive while a hand may occlude it between detector ticks. */
  foodOcclusionGraceMs: number;
}

export const POWER_PROFILES: Record<PowerMode, PowerProfile> = {
  eco: {
    mode: 'eco',
    label: 'Eco (Low battery)',
    cameraWidth: 960,
    cameraHeight: 720,
    cameraIdealFps: 15,
    cameraMaxFps: 18,
    // CPU delegate avoids pinning a second competing WebGL context alongside TFJS COCO-SSD.
    handDelegate: 'CPU',
    handTickMs: 160, // ~6 fps active on 320x240 proxy — crisp 1-pose lock
    idleTickMs: 500, // tiny 32x18 motion check only (~2 Hz) when nothing is moving
    adaptiveDutyMultiplier: 1.5,
    maxAdaptiveDelayMs: 480,
    foodIntervalHandPresentMs: 650,
    foodIntervalIdleMs: 1100,
    uiSyncIntervalMs: 200,
    motionWakeThreshold: 4.0,
    awakeHoldMs: 8000,
    autoSleepMs: 120_000, // release camera hardware after 2 min of inactivity
    foodOcclusionGraceMs: 2400,
  },
  balanced: {
    mode: 'balanced',
    label: 'Balanced',
    cameraWidth: 1280,
    cameraHeight: 960,
    cameraIdealFps: 20,
    cameraMaxFps: 24,
    handDelegate: 'GPU',
    handTickMs: 120, // ~8 fps active
    idleTickMs: 400,
    adaptiveDutyMultiplier: 1.2,
    maxAdaptiveDelayMs: 360,
    foodIntervalHandPresentMs: 450,
    foodIntervalIdleMs: 750,
    uiSyncIntervalMs: 160,
    motionWakeThreshold: 3.0,
    awakeHoldMs: 10_000,
    autoSleepMs: 180_000,
    foodOcclusionGraceMs: 1900,
  },
};

const STORAGE_KEY = 'health_guardian_power_mode_v1';

export function loadPowerMode(): PowerMode {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    return raw === 'balanced' ? 'balanced' : 'eco';
  } catch {
    return 'eco';
  }
}

export function savePowerMode(mode: PowerMode): void {
  try {
    window.localStorage.setItem(STORAGE_KEY, mode);
  } catch {
    // Ignore storage quota errors gracefully.
  }
}

/**
 * Pure mean absolute difference (0..255) between two equal-length grayscale luma frames.
 * Used to skip heavy ML inference completely when the camera is pointed at a static scene.
 */
export function computeMeanAbsDiff(prev: Uint8Array | null, curr: Uint8Array): number {
  if (!prev || prev.length !== curr.length || curr.length === 0) {
    // First frame always triggers one awake scan so existing objects are detected.
    return 255;
  }
  let sum = 0;
  for (let i = 0; i < curr.length; i++) {
    sum += Math.abs(curr[i] - prev[i]);
  }
  return sum / curr.length;
}

export interface ActivityGateInput {
  nowMs: number;
  lastActivityMs: number;
  motionScore: number;
  hasHand: boolean;
  hasTargetOrFood: boolean;
  profile: PowerProfile;
}

export interface ActivityGateResult {
  awake: boolean;
  shouldAutoSleep: boolean;
  nextLastActivityMs: number;
  recommendedDelayMs: number;
}

/**
 * Decides whether heavy hand/food ML models should run on this tick or sleep to save battery.
 */
export function evaluateActivityGate(input: ActivityGateInput): ActivityGateResult {
  const { nowMs, lastActivityMs, motionScore, hasHand, hasTargetOrFood, profile } = input;
  const detectedActivity =
    motionScore >= profile.motionWakeThreshold || hasHand || hasTargetOrFood;

  const nextLastActivityMs = detectedActivity ? nowMs : lastActivityMs;
  const idleMs = Math.max(0, nowMs - nextLastActivityMs);

  const shouldAutoSleep = idleMs >= profile.autoSleepMs;
  const awake = detectedActivity || idleMs < profile.awakeHoldMs;
  const recommendedDelayMs = awake ? profile.handTickMs : profile.idleTickMs;

  return {
    awake,
    shouldAutoSleep,
    nextLastActivityMs,
    recommendedDelayMs,
  };
}

/**
 * Computes cooperative next-tick delay enforcing thermal/battery headroom.
 */
export function computeAdaptiveTickDelay(
  elapsedMs: number,
  baseDelayMs: number,
  profile: PowerProfile,
): number {
  const boundedElapsed = Math.max(0, elapsedMs);
  const target = Math.max(baseDelayMs, boundedElapsed * profile.adaptiveDutyMultiplier);
  return Math.min(target, profile.maxAdaptiveDelayMs);
}
