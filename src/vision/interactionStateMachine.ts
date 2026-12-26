import {
  DEFAULT_INTERACTION_CONFIG,
  DetectedFoodObject,
  HandPosture,
  InteractionConfig,
  InteractionDebugMetrics,
  InteractionFrameInput,
  InteractionState,
  NormalizedBoundingBox,
  NormalizedLandmark,
  TrackedHand,
} from './interactionTypes';

export const FINGERTIP_INDICES = [4, 8, 12, 16, 20] as const;

export function distance2D(a: { x: number; y: number }, b: { x: number; y: number }): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  return Math.hypot(dx, dy);
}

export function getBoxCenter(box: NormalizedBoundingBox): { x: number; y: number } {
  return {
    x: box.x + box.width / 2,
    y: box.y + box.height / 2,
  };
}

export function pointToBoxDistance(point: { x: number; y: number }, box: NormalizedBoundingBox): number {
  const minX = box.x;
  const maxX = box.x + box.width;
  const minY = box.y;
  const maxY = box.y + box.height;
  const clampedX = Math.max(minX, Math.min(point.x, maxX));
  const clampedY = Math.max(minY, Math.min(point.y, maxY));
  return distance2D(point, { x: clampedX, y: clampedY });
}

export function getPalmCenter(landmarks: NormalizedLandmark[]): NormalizedLandmark {
  if (landmarks.length < 18) {
    return landmarks[0] ?? { x: 0, y: 0, z: 0 };
  }
  const wrist = landmarks[0];
  const indexMcp = landmarks[5];
  const middleMcp = landmarks[9];
  const pinkyMcp = landmarks[17];
  return {
    x: (wrist.x + indexMcp.x + middleMcp.x + pinkyMcp.x) / 4,
    y: (wrist.y + indexMcp.y + middleMcp.y + pinkyMcp.y) / 4,
    z: (wrist.z + indexMcp.z + middleMcp.z + pinkyMcp.z) / 4,
  };
}

/**
 * Computes minimum normalized distance from hand fingertips or palm center to a food bounding box.
 * Returns 0 if any fingertip or palm center lies inside the box.
 */
export function computeHandToBoxDistance(hand: TrackedHand, box: NormalizedBoundingBox): number {
  const palm = getPalmCenter(hand.landmarks);
  const candidates: NormalizedLandmark[] =
    hand.fingertips.length > 0 ? [...hand.fingertips, palm] : [hand.wrist, palm];
  let best = Number.POSITIVE_INFINITY;
  for (const pt of candidates) {
    const d = pointToBoxDistance(pt, box);
    if (d < best) best = d;
  }
  return Number.isFinite(best) ? best : 1;
}

/**
 * Estimates normalized finger curl (0 = fully open straight hand, 1 = tightly closed grasp)
 * using the ratio of fingertip-to-wrist vs PIP/MCP-to-wrist distances for index/middle/ring/pinky.
 * Works across camera scales because it is normalized by palm size.
 */
export function computeFingerCurl(landmarks: NormalizedLandmark[]): number {
  if (landmarks.length < 21) return 0;
  const wrist = landmarks[0];

  // Finger triples: [mcp, pip, tip]
  const fingerTriples: ReadonlyArray<readonly [number, number, number]> = [
    [5, 6, 8], // Index
    [9, 10, 12], // Middle
    [13, 14, 16], // Ring
    [17, 18, 20], // Pinky
  ];

  let curlSum = 0;
  let validCount = 0;

  for (const [mcpIdx, pipIdx, tipIdx] of fingerTriples) {
    const mcpDist = distance2D(wrist, landmarks[mcpIdx]);
    const pipDist = distance2D(wrist, landmarks[pipIdx]);
    const tipDist = distance2D(wrist, landmarks[tipIdx]);
    const reference = Math.max(pipDist, mcpDist, 0.0001);

    // Extended finger typically has tipDist / pipDist >= ~1.35.
    // Closed/curled finger typically pulls tipDist below ~0.95 * pipDist.
    const extensionRatio = tipDist / reference;
    const curl = (1.42 - extensionRatio) / (1.42 - 0.72);
    curlSum += Math.max(0, Math.min(1, curl));
    validCount += 1;
  }

  // Thumb opposition contribution (distance from thumb tip 4 to index MCP 5 normalized by palm width 5-17)
  const palmWidth = Math.max(distance2D(landmarks[5], landmarks[17]), 0.0001);
  const thumbSpan = distance2D(landmarks[4], landmarks[5]) / palmWidth;
  const thumbCurl = Math.max(0, Math.min(1, (1.15 - thumbSpan) / 0.7));

  if (validCount === 0) return 0;
  const fourFingerCurl = curlSum / validCount;
  return Math.round((fourFingerCurl * 0.8 + thumbCurl * 0.2) * 1000) / 1000;
}

export function classifyHandPosture(curl: number, graspThreshold: number): HandPosture {
  if (curl >= graspThreshold) return 'grasping';
  if (curl >= graspThreshold * 0.58) return 'curved';
  return 'open';
}

function clampBoxIoU(a: NormalizedBoundingBox, b: NormalizedBoundingBox): number {
  const x1 = Math.max(a.x, b.x);
  const y1 = Math.max(a.y, b.y);
  const x2 = Math.min(a.x + a.width, b.x + b.width);
  const y2 = Math.min(a.y + a.height, b.y + b.height);
  const interW = Math.max(0, x2 - x1);
  const interH = Math.max(0, y2 - y1);
  const inter = interW * interH;
  const union = a.width * a.height + b.width * b.height - inter;
  return union > 0 ? inter / union : 0;
}

/**
 * Counts how many fingertips are inside or very close to the product bounding box.
 */
function countContactingFingertips(
  hand: TrackedHand,
  box: NormalizedBoundingBox,
  margin: number,
): number {
  let count = 0;
  for (const tip of hand.fingertips) {
    if (pointToBoxDistance(tip, box) <= margin) count += 1;
  }
  return count;
}

/**
 * Stateful, deterministic Hand-to-Food Interaction State Machine.
 * Requires sustained multi-frame evidence of approach -> touch -> grasp -> lift/move
 * before emitting shouldTriggerAlert = true.
 */
export class HandFoodInteractionMachine {
  private readonly config: InteractionConfig;
  private state: InteractionState = 'IDLE';
  private paused = false;
  private lockedProductId: string | null = null;
  private lockedProductBoxOrigin: NormalizedBoundingBox | null = null;
  private lastTargetBox: NormalizedBoundingBox | null = null;
  private lastDistance: number | null = null;
  private lastHandCenter: { x: number; y: number } | null = null;
  private lastTimestampMs: number | null = null;
  private interactionStartMs: number | null = null;
  private lastTransitionAtMs = 0;
  private framesInState = 0;

  // Temporal evidence counters
  private nearStreak = 0;
  private touchStreak = 0;
  private touchStartMs: number | null = null;
  private graspStreak = 0;
  private graspStartMs: number | null = null;
  private pickupStreak = 0;
  private releaseStreak = 0;

  // Alert deduplication & cooldown
  private graspLocked = false;
  private cooldownUntilMs = 0;
  private lastTimeToTriggerMs: number | null = null;

  constructor(partialConfig?: Partial<InteractionConfig>) {
    this.config = { ...DEFAULT_INTERACTION_CONFIG, ...(partialConfig ?? {}) };
  }

  public setPaused(paused: boolean): void {
    this.paused = paused;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getState(): InteractionState {
    return this.state;
  }

  public reset(): void {
    this.state = 'IDLE';
    this.lockedProductId = null;
    this.lockedProductBoxOrigin = null;
    this.lastTargetBox = null;
    this.lastDistance = null;
    this.lastHandCenter = null;
    this.lastTimestampMs = null;
    this.interactionStartMs = null;
    this.framesInState = 0;
    this.nearStreak = 0;
    this.touchStreak = 0;
    this.touchStartMs = null;
    this.graspStreak = 0;
    this.graspStartMs = null;
    this.pickupStreak = 0;
    this.releaseStreak = 0;
    this.graspLocked = false;
    this.cooldownUntilMs = 0;
    this.lastTimeToTriggerMs = null;
  }

  private transition(next: InteractionState, timestampMs: number): void {
    if (this.state !== next) {
      this.state = next;
      this.lastTransitionAtMs = timestampMs;
      this.framesInState = 1;
    } else {
      this.framesInState += 1;
    }
  }

  /**
   * Selects the best (hand, food) pair, stabilizing target selection when multiple products
   * are close to each other by honoring the currently locked product ID when still nearby.
   */
  private selectPair(
    hands: TrackedHand[],
    foods: DetectedFoodObject[],
  ): {
    hand: TrackedHand;
    food: DetectedFoodObject;
    distance: number;
    curl: number;
    contactingTips: number;
  } | null {
    if (hands.length === 0 || foods.length === 0) return null;

    let bestScore = Number.POSITIVE_INFINITY;
    let best: {
      hand: TrackedHand;
      food: DetectedFoodObject;
      distance: number;
      curl: number;
      contactingTips: number;
    } | null = null;

    for (const hand of hands) {
      const curl = computeFingerCurl(hand.landmarks);
      for (const food of foods) {
        const dist = computeHandToBoxDistance(hand, food.box);
        const contactingTips = countContactingFingertips(
          hand,
          food.box,
          this.config.touchDistanceThreshold,
        );

        // Give modest hysteresis advantage to the locked product to stop jitter between nearby products.
        const isLocked = this.lockedProductId !== null && food.id === this.lockedProductId;
        const lockBonus = isLocked && dist <= this.config.maxTargetLockDistance ? 0.035 : 0;
        const tipBonus = contactingTips * 0.015;
        const score = dist - lockBonus - tipBonus;

        if (score < bestScore) {
          bestScore = score;
          best = { hand, food, distance: dist, curl, contactingTips };
        }
      }
    }
    return best;
  }

  public manualOverride(timestampMs: number, targetProduct: DetectedFoodObject | null): InteractionDebugMetrics {
    this.cooldownUntilMs = timestampMs + this.config.cooldownMs;
    this.graspLocked = true;
    this.transition('ALERT_TRIGGERED', timestampMs);
    this.lastTimeToTriggerMs = 0;

    return {
      state: this.state,
      activeHandIndex: null,
      targetProduct,
      handToFoodDistance: null,
      fingerCurl: null,
      handPosture: null,
      handVelocity: 0,
      boxMovement: 0,
      detectionConfidence: targetProduct?.confidence ?? null,
      framesInCurrentState: this.framesInState,
      timeToTriggerMs: 0,
      cooldownRemainingMs: this.config.cooldownMs,
      graspLocked: true,
      paused: this.paused,
      shouldTriggerAlert: true,
      triggerReason: 'Manual override triggered by user.',
      lastTransitionAtMs: this.lastTransitionAtMs,
    };
  }

  public update(frame: InteractionFrameInput): InteractionDebugMetrics {
    const { timestampMs, hands, foods } = frame;
    const cooldownRemainingMs = Math.max(0, Math.round(this.cooldownUntilMs - timestampMs));

    if (this.paused) {
      return {
        state: this.state,
        activeHandIndex: null,
        targetProduct: null,
        handToFoodDistance: null,
        fingerCurl: null,
        handPosture: null,
        handVelocity: 0,
        boxMovement: 0,
        detectionConfidence: null,
        framesInCurrentState: this.framesInState,
        timeToTriggerMs: this.lastTimeToTriggerMs,
        cooldownRemainingMs,
        graspLocked: this.graspLocked,
        paused: true,
        shouldTriggerAlert: false,
        triggerReason: null,
        lastTransitionAtMs: this.lastTransitionAtMs,
      };
    }

    const dtSec =
      this.lastTimestampMs !== null && timestampMs > this.lastTimestampMs
        ? (timestampMs - this.lastTimestampMs) / 1000
        : 0.033;

    const pair = this.selectPair(hands, foods);

    if (!pair) {
      this.nearStreak = 0;
      this.touchStreak = 0;
      this.touchStartMs = null;
      this.graspStreak = 0;
      this.graspStartMs = null;
      this.pickupStreak = 0;
      this.releaseStreak += 1;

      if (this.releaseStreak >= this.config.releaseFramesRequired) {
        this.graspLocked = false;
        this.lockedProductId = null;
        this.lockedProductBoxOrigin = null;
        this.interactionStartMs = null;
        this.lastTargetBox = null;
        this.lastDistance = null;
        this.lastHandCenter = null;
        this.transition('IDLE', timestampMs);
      } else {
        this.framesInState += 1;
      }

      this.lastTimestampMs = timestampMs;
      return {
        state: this.state,
        activeHandIndex: null,
        targetProduct: null,
        handToFoodDistance: null,
        fingerCurl: null,
        handPosture: null,
        handVelocity: 0,
        boxMovement: 0,
        detectionConfidence: null,
        framesInCurrentState: this.framesInState,
        timeToTriggerMs: this.lastTimeToTriggerMs,
        cooldownRemainingMs,
        graspLocked: this.graspLocked,
        paused: false,
        shouldTriggerAlert: false,
        triggerReason: null,
        lastTransitionAtMs: this.lastTransitionAtMs,
      };
    }

    const { hand, food, distance, curl, contactingTips } = pair;
    const posture = classifyHandPosture(curl, this.config.graspCurlThreshold);
    const palm = getPalmCenter(hand.landmarks);
    const palmInsideBox = pointToBoxDistance(palm, food.box) <= this.config.touchDistanceThreshold * 0.6;

    // Compute hand velocity & closing velocity toward the food box
    const handVelocity =
      this.lastHandCenter && dtSec > 0 ? distance2D(palm, this.lastHandCenter) / dtSec : 0;
    const closingVelocity =
      this.lastDistance !== null && dtSec > 0 ? (this.lastDistance - distance) / dtSec : 0;

    // Match locked product movement when tracking pickup
    const targetSwitched = this.lockedProductId !== null && this.lockedProductId !== food.id;
    let boxMovement = 0;
    if (!targetSwitched && this.lockedProductBoxOrigin) {
      boxMovement = distance2D(getBoxCenter(food.box), getBoxCenter(this.lockedProductBoxOrigin));
    } else if (!targetSwitched && this.lastTargetBox && clampBoxIoU(food.box, this.lastTargetBox) > 0.1) {
      boxMovement = distance2D(getBoxCenter(food.box), getBoxCenter(this.lastTargetBox));
    }

    const isNear = distance <= this.config.nearDistanceThreshold;
    const isTouching = distance <= this.config.touchDistanceThreshold || contactingTips >= 1;
    const isApproaching = closingVelocity >= this.config.approachVelocityThreshold;
    const isCarryingBox =
      isTouching &&
      contactingTips >= 2 &&
      boxMovement >= this.config.pickupBoxDisplacementThreshold * 1.4;
    const isGraspingPosture =
      isTouching &&
      ((posture === 'grasping' &&
        (contactingTips >= 2 || distance <= this.config.touchDistanceThreshold * 0.6)) ||
        (posture === 'curved' && (contactingTips >= 3 || (contactingTips >= 2 && palmInsideBox))) ||
        isCarryingBox);

    let shouldTriggerAlert = false;
    let triggerReason: string | null = null;

    if (isNear) {
      this.releaseStreak = 0;
      this.nearStreak += 1;
      if (this.interactionStartMs === null) {
        this.interactionStartMs = timestampMs;
      }
      if (this.lockedProductId === null || targetSwitched) {
        if (!isGraspingPosture || this.state === 'IDLE' || this.state === 'HAND_NEAR_PRODUCT') {
          this.lockedProductId = food.id;
          this.lockedProductBoxOrigin = { ...food.box };
          this.pickupStreak = 0;
          this.graspStreak = 0;
          this.graspStartMs = null;
        }
      }
    } else {
      this.nearStreak = 0;
      this.touchStreak = 0;
      this.touchStartMs = null;
      this.graspStreak = 0;
      this.graspStartMs = null;
      this.pickupStreak = 0;
      this.releaseStreak += 1;
    }

    if (isTouching) {
      this.touchStreak += 1;
      if (this.touchStartMs === null) {
        this.touchStartMs = timestampMs;
      }
      if (this.lockedProductBoxOrigin === null) {
        this.lockedProductId = food.id;
        this.lockedProductBoxOrigin = { ...food.box };
      }
    } else {
      this.touchStreak = 0;
      this.touchStartMs = null;
    }

    const touchHoldMs =
      this.touchStartMs !== null ? Math.max(0, timestampMs - this.touchStartMs) : 0;
    const isSustainedTouchHold = this.touchStreak >= 3 && touchHoldMs >= 1200;

    if (isGraspingPosture) {
      this.graspStreak += 1;
      if (this.graspStartMs === null) {
        this.graspStartMs = timestampMs;
      }
      if (this.lockedProductBoxOrigin === null || this.graspStreak === 1) {
        this.lockedProductId = food.id;
        this.lockedProductBoxOrigin = { ...food.box };
      }
    } else {
      this.graspStreak = Math.max(0, this.graspStreak - 1);
      if (this.graspStreak === 0) {
        this.graspStartMs = null;
      }
    }

    const graspHoldMs = this.graspStartMs !== null ? Math.max(0, timestampMs - this.graspStartMs) : 0;
    const isSustainedHold =
      this.graspStreak >= 6 ||
      (this.graspStreak >= this.config.graspFramesRequired && graspHoldMs >= 850) ||
      isSustainedTouchHold;
    const isProductPickedUp =
      (this.graspStreak >= this.config.graspFramesRequired &&
        (boxMovement >= this.config.pickupBoxDisplacementThreshold || isSustainedHold)) ||
      isSustainedTouchHold;

    if (isProductPickedUp) {
      this.pickupStreak += 1;
    } else if (this.state !== 'PRODUCT_PICKED_UP' && this.state !== 'ALERT_TRIGGERED') {
      this.pickupStreak = 0;
    }

    // Handle release reset so a subsequent separate grasp can trigger again after cooldown.
    if (this.releaseStreak >= this.config.releaseFramesRequired) {
      this.graspLocked = false;
      this.lockedProductId = null;
      this.lockedProductBoxOrigin = null;
      this.interactionStartMs = null;
      this.transition(isApproaching ? 'HAND_APPROACHING' : 'IDLE', timestampMs);
    } else if (this.graspLocked) {
      // Hold ALERT_TRIGGERED while user is still grasping/holding the same item.
      this.transition('ALERT_TRIGGERED', timestampMs);
    } else if (this.pickupStreak >= this.config.pickupFramesRequired) {
      if (timestampMs >= this.cooldownUntilMs) {
        this.graspLocked = true;
        this.cooldownUntilMs = timestampMs + this.config.cooldownMs;
        this.lastTimeToTriggerMs =
          this.interactionStartMs !== null ? Math.max(0, Math.round(timestampMs - this.interactionStartMs)) : 0;
        this.transition('ALERT_TRIGGERED', timestampMs);
        shouldTriggerAlert = true;
        triggerReason = isSustainedTouchHold
          ? `Sustained hand hold detected on ${food.displayLabel}.`
          : isSustainedHold && boxMovement < this.config.pickupBoxDisplacementThreshold
            ? `Sustained hold grasp detected on ${food.displayLabel}.`
            : `Sustained grasp and movement detected on ${food.displayLabel}.`;
      } else {
        this.transition('PRODUCT_PICKED_UP', timestampMs);
      }
    } else if (this.graspStreak >= this.config.graspFramesRequired) {
      this.transition('HAND_GRASPING_PRODUCT', timestampMs);
      if (boxMovement >= this.config.pickupBoxDisplacementThreshold) {
        this.transition('PRODUCT_PICKED_UP', timestampMs);
      }
    } else if (this.touchStreak >= this.config.touchFramesRequired) {
      this.transition('HAND_TOUCHING_PRODUCT', timestampMs);
    } else if (this.nearStreak >= this.config.nearFramesRequired) {
      this.transition('HAND_NEAR_PRODUCT', timestampMs);
    } else if (isApproaching) {
      if (this.interactionStartMs === null) {
        this.interactionStartMs = timestampMs;
      }
      this.transition('HAND_APPROACHING', timestampMs);
    } else if (this.state === 'HAND_NEAR_PRODUCT' || this.state === 'HAND_APPROACHING') {
      this.framesInState += 1;
    } else {
      this.transition('IDLE', timestampMs);
    }

    const detectionConfidence = Math.round(((hand.confidence + food.confidence) / 2) * 1000) / 1000;

    this.lastDistance = distance;
    this.lastHandCenter = { x: palm.x, y: palm.y };
    this.lastTargetBox = { ...food.box };
    this.lastTimestampMs = timestampMs;

    return {
      state: this.state,
      activeHandIndex: hand.handIndex,
      targetProduct: food,
      handToFoodDistance: Math.round(distance * 1000) / 1000,
      fingerCurl: curl,
      handPosture: posture,
      handVelocity: Math.round(handVelocity * 1000) / 1000,
      boxMovement: Math.round(boxMovement * 1000) / 1000,
      detectionConfidence,
      framesInCurrentState: this.framesInState,
      timeToTriggerMs: this.lastTimeToTriggerMs,
      cooldownRemainingMs: Math.max(0, Math.round(this.cooldownUntilMs - timestampMs)),
      graspLocked: this.graspLocked,
      paused: false,
      shouldTriggerAlert,
      triggerReason,
      lastTransitionAtMs: this.lastTransitionAtMs,
      stateHoldMs: isGraspingPosture ? graspHoldMs : isTouching ? touchHoldMs : 0,
    };
  }
}
