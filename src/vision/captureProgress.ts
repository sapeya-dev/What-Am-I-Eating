import { InteractionState } from './interactionTypes.ts';

export const CLOSE_UP_HOLD_MS = 700;
export const HAND_ITEM_HOLD_MS = 750;
export const STEADY_SCENE_HOLD_MS = 1000;
export const TOUCH_HOLD_MS = 900;
export const GRASP_HOLD_MS = 650;
export const SWAP_COOLDOWN_MS = 2000;

export type CapturePhase =
  | 'idle'
  | 'detected'
  | 'capturing'
  | 'captured'
  | 'analyzing'
  | 'speaking'
  | 'ready_next'
  | 'retry';

export interface CaptureProgressState {
  /** Integer percentage from 0 to 100 representing live capture readiness toward audio output. */
  percent: number;
  phase: CapturePhase;
  targetLabel: string | null;
  /** Short hint key mapped to localized English / Tamil copy in the UI component. */
  hintKey:
    | 'show_food'
    | 'hold_closer'
    | 'hold_steady'
    | 'almost_done'
    | 'preparing_audio'
    | 'playing_audio'
    | 'swap_item'
    | 'retry_clearer';
}

export interface CaptureProgressInput {
  interactionState: InteractionState;
  targetLabel: string | null;
  foodCount: number;
  handCount: number;
  topFoodConfidence: number | null;
  topFoodArea: number;
  focusElapsedMs: number;
  /** Elapsed ms of a hand held steady in front of camera (works for wrapped snacks/bars). */
  handHoldElapsedMs?: number;
  /** Elapsed ms of a newly entered object held steady with fingers hidden behind the pack. */
  steadySceneElapsedMs?: number;
  stateHoldMs?: number;
  graspLocked: boolean;
  cooldownRemainingMs: number;
  analyzing?: boolean;
  speaking?: boolean;
  hasError?: boolean;
}

export const INITIAL_CAPTURE_PROGRESS: CaptureProgressState = {
  percent: 0,
  phase: 'idle',
  targetLabel: null,
  hintKey: 'show_food',
};

function clampPercent(val: number): number {
  if (!Number.isFinite(val)) return 0;
  return Math.max(0, Math.min(100, Math.round(val)));
}

/**
 * Computes a truthful 0–100% fingerprint-style capture progress value from live
 * on-device hand-to-food state machine signals and close-up hold duration.
 * Never fabricates progress when no food or hand is visible.
 */
export function computeCaptureProgress(input: CaptureProgressInput): CaptureProgressState {
  const {
    interactionState,
    targetLabel,
    foodCount,
    handCount,
    topFoodConfidence,
    topFoodArea,
    focusElapsedMs,
    handHoldElapsedMs = 0,
    steadySceneElapsedMs = 0,
    stateHoldMs = 0,
    graspLocked,
    cooldownRemainingMs,
    analyzing = false,
    speaking = false,
    hasError = false,
  } = input;

  if (analyzing) {
    return {
      percent: 100,
      phase: 'analyzing',
      targetLabel,
      hintKey: 'preparing_audio',
    };
  }

  if (speaking) {
    return {
      percent: 100,
      phase: 'speaking',
      targetLabel,
      hintKey: 'playing_audio',
    };
  }

  if (hasError) {
    return {
      percent: 0,
      phase: 'retry',
      targetLabel,
      hintKey: 'retry_clearer',
    };
  }

  // After audio completes on an item, show ready-to-swap state instead of looping 100%.
  if (graspLocked || cooldownRemainingMs > 0) {
    return {
      percent: 100,
      phase: 'ready_next',
      targetLabel,
      hintKey: 'swap_item',
    };
  }

  // Path 1: Close-up high-confidence food hold (0% -> 100% over CLOSE_UP_HOLD_MS).
  let focusPercent = 0;
  if (focusElapsedMs > 0) {
    const ratio = Math.min(1, focusElapsedMs / CLOSE_UP_HOLD_MS);
    focusPercent = 18 + ratio * 82;
  }

  // Path 2: Hand-to-food grasp interaction state machine progression.
  let handPercent = 0;
  switch (interactionState) {
    case 'IDLE':
      handPercent = 0;
      break;
    case 'HAND_APPROACHING':
      handPercent = 20;
      break;
    case 'HAND_NEAR_PRODUCT':
      handPercent = 35;
      break;
    case 'HAND_TOUCHING_PRODUCT': {
      const touchRatio = Math.min(1, Math.max(0, stateHoldMs) / TOUCH_HOLD_MS);
      handPercent = 50 + touchRatio * 45;
      break;
    }
    case 'HAND_GRASPING_PRODUCT': {
      const graspRatio = Math.min(1, Math.max(0, stateHoldMs) / GRASP_HOLD_MS);
      handPercent = 68 + graspRatio * 27;
      break;
    }
    case 'PRODUCT_PICKED_UP':
      handPercent = 94;
      break;
    case 'ALERT_TRIGGERED':
      handPercent = 100;
      break;
  }

  // Path 3: Hand holding ANY item (including wrapped chocolate bars/packets COCO-SSD doesn't know).
  let handItemPercent = 0;
  if (handHoldElapsedMs > 0) {
    const ratio = Math.min(1, handHoldElapsedMs / HAND_ITEM_HOLD_MS);
    handItemPercent = 20 + ratio * 80;
  }

  // Path 4: New object placed/held steady in camera view (even with fingers hidden behind pack).
  let steadyScenePercent = 0;
  if (steadySceneElapsedMs > 0) {
    const ratio = Math.min(1, steadySceneElapsedMs / STEADY_SCENE_HOLD_MS);
    steadyScenePercent = 20 + ratio * 80;
  }

  const rawPercent = Math.max(focusPercent, handPercent, handItemPercent, steadyScenePercent);
  if (rawPercent >= 100) {
    return {
      percent: 100,
      phase: 'captured',
      targetLabel,
      hintKey: 'preparing_audio',
    };
  }

  if (rawPercent >= 18) {
    const percent = clampPercent(rawPercent);
    return {
      percent,
      phase: 'capturing',
      targetLabel,
      hintKey: percent >= 75 ? 'almost_done' : 'hold_steady',
    };
  }

  // Food or hand spotted, give gentle early lock feedback (10–15%) so user knows it sees them.
  if (foodCount > 0) {
    const conf = topFoodConfidence ?? 0;
    const isTooSmallOrWeak = conf < 0.65 || topFoodArea < 0.08;
    const earlyPct = isTooSmallOrWeak ? clampPercent(8 + Math.min(1, conf) * 10) : 18;
    return {
      percent: earlyPct,
      phase: 'detected',
      targetLabel,
      hintKey: isTooSmallOrWeak ? 'hold_closer' : 'hold_steady',
    };
  }

  if (handCount > 0) {
    return {
      percent: 16,
      phase: 'detected',
      targetLabel: null,
      hintKey: 'hold_steady',
    };
  }

  return INITIAL_CAPTURE_PROGRESS;
}
