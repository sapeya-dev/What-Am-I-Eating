import type { ObjectDetection } from '@tensorflow-models/coco-ssd';
import { DetectedFoodObject, FoodCategory, NormalizedBoundingBox } from './interactionTypes';
import type { ModelStatus } from './mediapipeHandLandmarker';

export interface FoodObjectDetectorPort {
  readonly modelName: string;
  getStatus(): { status: ModelStatus; error: string | null };
  initialize(): Promise<void>;
  detect(source: HTMLVideoElement | HTMLCanvasElement, timestampMs: number): Promise<DetectedFoodObject[]>;
  dispose(): void;
}

/**
 * Classes natively supported by TensorFlow.js COCO-SSD (mobilenet_v2).
 * Note: COCO-SSD frequently groups visually similar round fruits (e.g., guava, pear, lime, green apple)
 * under the coarse "apple" or "orange" class. Therefore fruit detections are treated as coarse region
 * candidates and sent to Gemini Vision for fine-grained identification on grasp/trigger.
 */
export const COCO_SSD_FOOD_CLASS_MAP: Record<string, { category: FoodCategory; displayLabel: string }> = {
  apple: { category: 'fruit', displayLabel: 'Fruit candidate (coarse: apple)' },
  banana: { category: 'fruit', displayLabel: 'Fruit candidate (coarse: banana)' },
  orange: { category: 'fruit', displayLabel: 'Fruit candidate (coarse: orange)' },
  bottle: { category: 'soft_drink_bottle', displayLabel: 'Bottle / Drink candidate' },
  cup: { category: 'beverage_container', displayLabel: 'Cup / Beverage candidate' },
  bowl: { category: 'prepared_food', displayLabel: 'Bowl / Food candidate' },
  sandwich: { category: 'prepared_food', displayLabel: 'Sandwich candidate' },
  'hot dog': { category: 'prepared_food', displayLabel: 'Hot Dog candidate' },
  pizza: { category: 'prepared_food', displayLabel: 'Pizza candidate' },
  donut: { category: 'snack_packet', displayLabel: 'Round food candidate (coarse: donut)' },
  cake: { category: 'prepared_food', displayLabel: 'Cake candidate' },
  broccoli: { category: 'prepared_food', displayLabel: 'Broccoli candidate' },
  carrot: { category: 'prepared_food', displayLabel: 'Carrot candidate' },
};

/**
 * Honest model capability documentation:
 * COCO-SSD does NOT contain dedicated labels for wrapped packaged retail snacks
 * or fine-grained produce like guava, pear, mango, or kiwi.
 * Plug a custom TFLite / TF.js object detector via registerCustomFoodDetector() to add them.
 */
export const MISSING_CUSTOM_FOOD_CLASSES = [
  'Fine-grained fruits (guava, pear, mango, lime, kiwi — COCO-SSD often labels round green fruit as "apple")',
  'Chocolate bar (wrapped retail pack)',
  'Biscuit packet',
  'Snack packet / crisp bag',
  'Branded soft drink bottle (exact SKU requires Gemini or Open Food Facts barcode)',
] as const;

let customDetectorFactory: (() => FoodObjectDetectorPort) | null = null;

export function registerCustomFoodDetector(factory: () => FoodObjectDetectorPort): void {
  customDetectorFactory = factory;
}

export function createFoodObjectDetector(): FoodObjectDetectorPort {
  if (customDetectorFactory) {
    return customDetectorFactory();
  }
  return new CocoSsdFoodDetectorAdapter();
}

interface TrackedBoxRecord {
  id: string;
  category: FoodCategory;
  displayLabel: string;
  box: NormalizedBoundingBox;
  lastSeenMs: number;
  sawFruit: boolean;
}

const ROUND_FLICKER_RAW_LABELS = new Set(['apple', 'orange', 'donut', 'cake', 'bowl']);

/**
 * COCO-SSD frequently misclassifies the recessed calyx/stem pit on the bottom of an apple,
 * pear, or guava as a "donut". Allow overlapping tracks to match across round-food classes so
 * rotating a fruit does not flicker the label to "donut" or break the grasp state machine.
 */
export function isCompatibleTrackMatch(
  existingCategory: FoodCategory,
  existingSawFruit: boolean,
  incomingCategory: FoodCategory,
  incomingRawLabel: string,
  iou: number,
  dist: number,
): boolean {
  if (existingCategory === incomingCategory) {
    return iou >= 0.08 || dist <= 0.24;
  }
  if (
    existingSawFruit &&
    ROUND_FLICKER_RAW_LABELS.has(incomingRawLabel.toLowerCase()) &&
    (iou >= 0.25 || dist <= 0.14)
  ) {
    return true;
  }
  return false;
}

function boxIoU(a: NormalizedBoundingBox, b: NormalizedBoundingBox): number {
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

function centerDist(a: NormalizedBoundingBox, b: NormalizedBoundingBox): number {
  const ax = a.x + a.width / 2;
  const ay = a.y + a.height / 2;
  const bx = b.x + b.width / 2;
  const by = b.y + b.height / 2;
  return Math.hypot(ax - bx, ay - by);
}

/**
 * Separate on-device object detection module backed by @tensorflow-models/coco-ssd.
 * Uses IoU + centroid tracking so moving/lifting a detected item keeps a STABLE track ID
 * across frames instead of breaking the grasp/pickup state machine.
 */
export class CocoSsdFoodDetectorAdapter implements FoodObjectDetectorPort {
  public readonly modelName = 'COCO-SSD (lite_mobilenet_v2)';
  private model: ObjectDetection | null = null;
  private status: ModelStatus = 'idle';
  private errorMessage: string | null = null;
  private minConfidence = 0.28;
  private nextTrackNum = 1;
  private tracks: TrackedBoxRecord[] = [];

  public getStatus(): { status: ModelStatus; error: string | null } {
    return { status: this.status, error: this.errorMessage };
  }

  public async initialize(): Promise<void> {
    if (this.status === 'ready' && this.model) return;
    if (this.status === 'loading') return;

    this.status = 'loading';
    this.errorMessage = null;

    try {
      const tf = await import('@tensorflow/tfjs');
      await tf.ready();
      const cocoSsd = await import('@tensorflow-models/coco-ssd');
      this.model = await cocoSsd.load({ base: 'lite_mobilenet_v2' });
      this.status = 'ready';
    } catch (err) {
      this.status = 'error';
      const detail = err instanceof Error ? err.message : 'Unable to load COCO-SSD detector.';
      this.errorMessage = `Food Object Detector could not load (${detail}). Check internet access for the model weights download.`;
    }
  }

  private assignStableTrack(
    category: FoodCategory,
    rawLabel: string,
    displayLabel: string,
    box: NormalizedBoundingBox,
    timestampMs: number,
    usedIds: Set<string>,
  ): { id: string; category: FoodCategory; displayLabel: string } {
    // Match by same category, or allow a fruit track to absorb overlapping "donut" bottom-view flickers.
    let bestTrack: TrackedBoxRecord | null = null;
    let bestScore = -1;

    for (const track of this.tracks) {
      if (usedIds.has(track.id)) continue;
      if (timestampMs - track.lastSeenMs > 1800) continue;

      const iou = boxIoU(track.box, box);
      const dist = centerDist(track.box, box);
      if (
        !isCompatibleTrackMatch(
          track.category,
          track.sawFruit,
          category,
          rawLabel,
          iou,
          dist,
        )
      ) {
        continue;
      }

      const categoryBonus = track.category === category ? 0.35 : 0;
      const score = iou * 2 + Math.max(0, 1 - dist * 2.5) + categoryBonus;
      if (score > bestScore) {
        bestScore = score;
        bestTrack = track;
      }
    }

    if (bestTrack) {
      bestTrack.box = box;
      bestTrack.lastSeenMs = timestampMs;
      if (category === 'fruit') {
        bestTrack.category = 'fruit';
        bestTrack.displayLabel = displayLabel;
        bestTrack.sawFruit = true;
      }
      usedIds.add(bestTrack.id);
      return {
        id: bestTrack.id,
        // Keep fruit identity sticky when the bottom calyx flickers to coarse "donut".
        category: bestTrack.sawFruit && rawLabel === 'donut' ? 'fruit' : category,
        displayLabel: bestTrack.sawFruit && rawLabel === 'donut' ? bestTrack.displayLabel : displayLabel,
      };
    }

    const newId = `${category}-${this.nextTrackNum++}`;
    this.tracks.push({
      id: newId,
      category,
      displayLabel,
      box,
      lastSeenMs: timestampMs,
      sawFruit: category === 'fruit',
    });
    usedIds.add(newId);
    return { id: newId, category, displayLabel };
  }

  public async detect(
    source: HTMLVideoElement | HTMLCanvasElement,
    timestampMs: number,
  ): Promise<DetectedFoodObject[]> {
    if (!this.model || this.status !== 'ready') return [];
    const isVideo = source instanceof HTMLVideoElement;
    if (isVideo && (source.readyState < 2 || source.videoWidth === 0 || source.videoHeight === 0)) {
      return [];
    }
    const vw = isVideo ? source.videoWidth : source.width;
    const vh = isVideo ? source.videoHeight : source.height;
    if (vw === 0 || vh === 0) return [];

    try {
      const predictions = await this.model.detect(source, 10, this.minConfidence);

      // Drop stale tracks older than 2s
      this.tracks = this.tracks.filter((t) => timestampMs - t.lastSeenMs <= 2000);
      const usedIds = new Set<string>();
      const results: DetectedFoodObject[] = [];

      for (let i = 0; i < predictions.length; i++) {
        const pred = predictions[i];
        const key = pred.class.toLowerCase();
        const mapping = COCO_SSD_FOOD_CLASS_MAP[key];
        if (!mapping) continue;

        const [rawX, rawY, rawW, rawH] = pred.bbox;
        const x = Math.max(0, Math.min(1, rawX / vw));
        const y = Math.max(0, Math.min(1, rawY / vh));
        const width = Math.max(0, Math.min(1 - x, rawW / vw));
        const height = Math.max(0, Math.min(1 - y, rawH / vh));
        if (width < 0.025 || height < 0.025) continue;

        const box = { x, y, width, height };
        const stable = this.assignStableTrack(
          mapping.category,
          key,
          mapping.displayLabel,
          box,
          timestampMs,
          usedIds,
        );

        results.push({
          id: stable.id,
          rawLabel: key,
          displayLabel: stable.displayLabel,
          category: stable.category,
          box,
          confidence: Math.round(pred.score * 1000) / 1000,
          timestampMs,
          sourceModel: this.modelName,
        });
      }

      return results;
    } catch {
      return [];
    }
  }

  public dispose(): void {
    try {
      this.model?.dispose();
    } catch {
      // Ignore cleanup errors.
    }
    this.model = null;
    this.tracks = [];
    this.nextTrackNum = 1;
    this.status = 'idle';
  }
}
