export interface NormalizedLandmark {
  x: number; // 0..1 normalized image coordinate
  y: number; // 0..1 normalized image coordinate
  z: number; // relative depth from MediaPipe
}

export interface NormalizedBoundingBox {
  x: number; // top-left X (0..1)
  y: number; // top-left Y (0..1)
  width: number; // width (0..1)
  height: number; // height (0..1)
}

export type HandPosture = 'open' | 'curved' | 'grasping';

export interface TrackedHand {
  handIndex: number;
  handedness: 'Left' | 'Right' | 'Unknown';
  confidence: number;
  landmarks: NormalizedLandmark[]; // 21 MediaPipe landmarks
  wrist: NormalizedLandmark;
  fingertips: NormalizedLandmark[]; // indices 4, 8, 12, 16, 20
}

export type FoodCategory =
  | 'chocolate_bar'
  | 'biscuit_packet'
  | 'soft_drink_bottle'
  | 'snack_packet'
  | 'fruit'
  | 'prepared_food'
  | 'beverage_container';

export interface DetectedFoodObject {
  id: string;
  rawLabel: string;
  displayLabel: string;
  category: FoodCategory;
  box: NormalizedBoundingBox;
  confidence: number;
  timestampMs: number;
  sourceModel: string; // e.g., 'coco-ssd-mobilenet_v2' or 'custom-food-detector'
}

export type InteractionState =
  | 'IDLE'
  | 'HAND_APPROACHING'
  | 'HAND_NEAR_PRODUCT'
  | 'HAND_TOUCHING_PRODUCT'
  | 'HAND_GRASPING_PRODUCT'
  | 'PRODUCT_PICKED_UP'
  | 'ALERT_TRIGGERED';

export interface InteractionConfig {
  nearDistanceThreshold: number; // normalized distance <= near -> HAND_NEAR_PRODUCT
  touchDistanceThreshold: number; // normalized distance <= touch -> HAND_TOUCHING_PRODUCT
  approachVelocityThreshold: number; // closing speed (units/sec) toward box
  graspCurlThreshold: number; // 0..1 finger curl threshold indicating curled grasp
  pickupBoxDisplacementThreshold: number; // normalized movement delta confirming product lift/move
  nearFramesRequired: number;
  touchFramesRequired: number;
  graspFramesRequired: number;
  pickupFramesRequired: number;
  releaseFramesRequired: number; // consecutive frames away before unlocking same grasp
  cooldownMs: number;
  maxTargetLockDistance: number;
}

export interface InteractionDebugMetrics {
  state: InteractionState;
  activeHandIndex: number | null;
  targetProduct: DetectedFoodObject | null;
  handToFoodDistance: number | null;
  fingerCurl: number | null;
  handPosture: HandPosture | null;
  handVelocity: number;
  boxMovement: number;
  detectionConfidence: number | null;
  framesInCurrentState: number;
  timeToTriggerMs: number | null;
  cooldownRemainingMs: number;
  graspLocked: boolean;
  paused: boolean;
  shouldTriggerAlert: boolean;
  triggerReason: string | null;
  lastTransitionAtMs: number;
  stateHoldMs?: number;
}

export interface InteractionFrameInput {
  timestampMs: number;
  hands: TrackedHand[];
  foods: DetectedFoodObject[];
}

export const INTERACTION_STATE_ORDER: readonly InteractionState[] = [
  'IDLE',
  'HAND_APPROACHING',
  'HAND_NEAR_PRODUCT',
  'HAND_TOUCHING_PRODUCT',
  'HAND_GRASPING_PRODUCT',
  'PRODUCT_PICKED_UP',
  'ALERT_TRIGGERED',
] as const;

export const DEFAULT_INTERACTION_CONFIG: InteractionConfig = {
  nearDistanceThreshold: 0.18,
  touchDistanceThreshold: 0.048,
  approachVelocityThreshold: 0.08,
  graspCurlThreshold: 0.34, // Supports holding larger round fruits (apple, guava, orange) as well as small packs
  pickupBoxDisplacementThreshold: 0.025,
  nearFramesRequired: 2,
  touchFramesRequired: 2,
  graspFramesRequired: 3,
  pickupFramesRequired: 2,
  releaseFramesRequired: 5,
  cooldownMs: 10_000,
  maxTargetLockDistance: 0.25,
};

// MediaPipe 21-landmark skeleton connections
export const HAND_SKELETON_CONNECTIONS: ReadonlyArray<readonly [number, number]> = [
  [0, 1], [1, 2], [2, 3], [3, 4], // Thumb
  [0, 5], [5, 6], [6, 7], [7, 8], // Index
  [5, 9], [9, 10], [10, 11], [11, 12], // Middle
  [9, 13], [13, 14], [14, 15], [15, 16], // Ring
  [13, 17], [17, 18], [18, 19], [19, 20], // Pinky
  [0, 17], // Palm base
];
