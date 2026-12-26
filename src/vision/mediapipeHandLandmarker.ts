import type { HandLandmarker as HandLandmarkerType } from '@mediapipe/tasks-vision';
import {
  GraspDetectionEvent,
  HandTrackingCapabilities,
  HandTrackingPort,
} from './handTrackingPort';
import { FINGERTIP_INDICES } from './interactionStateMachine';
import { TrackedHand } from './interactionTypes';

export type ModelStatus = 'idle' | 'loading' | 'ready' | 'error';

const MEDIAPIPE_WASM_CDN =
  'https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@0.10.22-rc.20250304/wasm';
const HAND_LANDMARKER_MODEL_URL =
  'https://storage.googleapis.com/mediapipe-models/hand_landmarker/hand_landmarker/float16/1/hand_landmarker.task';

const BENIGN_MEDIAPIPE_INFO_RE =
  /^INFO:\s*(Created TensorFlow Lite XNNPACK delegate|.*inference feedback)/i;

function isBenignMediaPipeInfo(args: unknown[]): boolean {
  return (
    args.length > 0 &&
    typeof args[0] === 'string' &&
    BENIGN_MEDIAPIPE_INFO_RE.test(args[0])
  );
}

function withBenignMediaPipeInfoRedirectSync<T>(fn: () => T): T {
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    if (isBenignMediaPipeInfo(args)) {
      console.info(...args);
      return;
    }
    originalError.apply(console, args);
  };
  try {
    return fn();
  } finally {
    console.error = originalError;
  }
}

async function withBenignMediaPipeInfoRedirectAsync<T>(fn: () => Promise<T>): Promise<T> {
  const originalError = console.error;
  console.error = (...args: unknown[]) => {
    if (isBenignMediaPipeInfo(args)) {
      console.info(...args);
      return;
    }
    originalError.apply(console, args);
  };
  try {
    return await fn();
  } finally {
    console.error = originalError;
  }
}

/**
 * Real Google MediaPipe Hand Landmarker wrapper (runs on-device in browser via WASM/WebGL).
 * Tracks up to 2 hands and all 21 landmarks per hand.
 * Never returns hardcoded or fake coordinates; reports honest loading/error states.
 */
export class MediaPipeHandLandmarkerService {
  private landmarker: HandLandmarkerType | null = null;
  private status: ModelStatus = 'idle';
  private errorMessage: string | null = null;
  private lastTimestampMs = -1;
  private activeDelegate: 'CPU' | 'GPU' | null = null;
  private firstFrameProcessed = false;

  public getStatus(): { status: ModelStatus; error: string | null } {
    return { status: this.status, error: this.errorMessage };
  }

  public getActiveDelegate(): 'CPU' | 'GPU' | null {
    return this.activeDelegate;
  }

  public async initialize(preferredDelegate: 'CPU' | 'GPU' = 'CPU'): Promise<void> {
    if (
      this.status === 'ready' &&
      this.landmarker &&
      this.activeDelegate === preferredDelegate
    ) {
      return;
    }
    if (this.status === 'loading') return;

    // Cleanly switch delegate if power mode changed between Eco (CPU) and Balanced (GPU).
    if (this.landmarker && this.activeDelegate !== preferredDelegate) {
      this.dispose();
    }

    this.status = 'loading';
    this.errorMessage = null;
    this.firstFrameProcessed = false;

    try {
      const vision = await import('@mediapipe/tasks-vision');
      const fileset = await vision.FilesetResolver.forVisionTasks(MEDIAPIPE_WASM_CDN);

      const fallbackDelegate: 'CPU' | 'GPU' = preferredDelegate === 'GPU' ? 'CPU' : 'GPU';
      await withBenignMediaPipeInfoRedirectAsync(async () => {
        try {
          this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: HAND_LANDMARKER_MODEL_URL,
              delegate: preferredDelegate,
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.4,
            minHandPresenceConfidence: 0.4,
            minTrackingConfidence: 0.35,
          });
          this.activeDelegate = preferredDelegate;
        } catch {
          this.landmarker = await vision.HandLandmarker.createFromOptions(fileset, {
            baseOptions: {
              modelAssetPath: HAND_LANDMARKER_MODEL_URL,
              delegate: fallbackDelegate,
            },
            runningMode: 'VIDEO',
            numHands: 2,
            minHandDetectionConfidence: 0.4,
            minHandPresenceConfidence: 0.4,
            minTrackingConfidence: 0.35,
          });
          this.activeDelegate = fallbackDelegate;
        }
      });

      this.status = 'ready';
    } catch (err) {
      this.status = 'error';
      const detail = err instanceof Error ? err.message : 'Unable to load MediaPipe Hand Landmarker.';
      this.errorMessage = `Hand Landmarker could not load (${detail}). Check internet access for the WASM/model download.`;
    }
  }

  public detect(
    source: HTMLVideoElement | HTMLCanvasElement,
    timestampMs: number,
  ): TrackedHand[] {
    if (!this.landmarker || this.status !== 'ready') return [];
    const isVideo = source instanceof HTMLVideoElement;
    if (isVideo && (source.readyState < 2 || source.videoWidth === 0 || source.videoHeight === 0)) {
      return [];
    }
    if (!isVideo && (source.width === 0 || source.height === 0)) {
      return [];
    }

    // MediaPipe VIDEO mode requires strictly monotonically increasing timestamps.
    const safeTs = timestampMs > this.lastTimestampMs ? timestampMs : this.lastTimestampMs + 1;
    this.lastTimestampMs = safeTs;

    try {
      const landmarker = this.landmarker;
      const result = this.firstFrameProcessed
        ? landmarker.detectForVideo(source, safeTs)
        : withBenignMediaPipeInfoRedirectSync(() => landmarker.detectForVideo(source, safeTs));
      this.firstFrameProcessed = true;
      if (!result.landmarks || result.landmarks.length === 0) return [];

      return result.landmarks.slice(0, 2).map((lmList, index) => {
        const handednessEntry = result.handednesses?.[index]?.[0];
        const category = handednessEntry?.categoryName;
        const handedness: TrackedHand['handedness'] =
          category === 'Left' || category === 'Right' ? category : 'Unknown';
        const confidence = Math.max(0, Math.min(1, handednessEntry?.score ?? 0.5));

        const normalized = lmList.map((lm) => ({
          x: Math.max(0, Math.min(1, lm.x)),
          y: Math.max(0, Math.min(1, lm.y)),
          z: lm.z,
        }));

        const fingertips = FINGERTIP_INDICES.map((i) => normalized[i]).filter(Boolean);
        return {
          handIndex: index,
          handedness,
          confidence,
          landmarks: normalized,
          wrist: normalized[0],
          fingertips,
        };
      });
    } catch {
      return [];
    }
  }

  public dispose(): void {
    try {
      this.landmarker?.close();
    } catch {
      // Ignore dispose errors cleanly.
    }
    this.landmarker = null;
    this.status = 'idle';
    this.lastTimestampMs = -1;
    this.activeDelegate = null;
  }
}

/**
 * Adapter bridging MediaPipeHandLandmarkerService to the Version 1 HandTrackingPort interface.
 */
export class MediaPipeHandTrackingAdapter implements HandTrackingPort {
  private service = new MediaPipeHandLandmarkerService();
  private rafId: number | null = null;
  private running = false;

  getCapabilities(): HandTrackingCapabilities {
    return {
      enabled: true,
      version: 'v2-mediapipe',
      description:
        'Real-time MediaPipe Hand Landmarker tracks up to 2 hands and 21 landmarks on-device.',
    };
  }

  async start(
    videoElement: HTMLVideoElement,
    onEvent: (event: GraspDetectionEvent) => void,
  ): Promise<void> {
    await this.service.initialize();
    this.running = true;
    const tick = () => {
      if (!this.running) return;
      const hands = this.service.detect(videoElement, performance.now());
      if (hands.length > 0) {
        onEvent({
          detected: false, // State machine determines true grasp; this emits raw presence only.
          timestampMs: performance.now(),
          confidence: hands[0].confidence,
          handedness:
            hands[0].handedness === 'Left'
              ? 'left'
              : hands[0].handedness === 'Right'
                ? 'right'
                : undefined,
        });
      }
      this.rafId = window.requestAnimationFrame(tick);
    };
    this.rafId = window.requestAnimationFrame(tick);
  }

  stop(): void {
    this.running = false;
    if (this.rafId !== null) {
      window.cancelAnimationFrame(this.rafId);
      this.rafId = null;
    }
    this.service.dispose();
  }
}
