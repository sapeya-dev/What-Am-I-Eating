/**
 * Modular extension boundary for Version 2 MediaPipe hand-tracking integration.
 *
 * Version 1 intentionally does NOT perform hand-grasp detection or hand landmark tracking.
 * Camera frames are captured explicitly when the user presses "Scan Food" or uploads an image.
 * In Version 2, a MediaPipeHandTrackingAdapter can implement HandTrackingPort and plug into
 * the scanner pipeline without modifying the evaluation or UI layers.
 */

export interface GraspDetectionEvent {
  detected: boolean;
  timestampMs: number;
  confidence: number;
  handedness?: 'left' | 'right';
}

export interface HandTrackingCapabilities {
  enabled: boolean;
  version: 'v1-disabled' | 'v2-mediapipe';
  description: string;
}

export interface HandTrackingPort {
  getCapabilities(): HandTrackingCapabilities;
  start(videoElement: HTMLVideoElement, onEvent: (event: GraspDetectionEvent) => void): Promise<void>;
  stop(): void;
}

export class NoOpHandTrackingAdapter implements HandTrackingPort {
  getCapabilities(): HandTrackingCapabilities {
    return {
      enabled: false,
      version: 'v1-disabled',
      description: 'Hand-grasp detection is not active in Version 1. Capture scans manually using the Scan Food button.',
    };
  }

  async start(): Promise<void> {
    // Intentionally inactive in Version 1.
  }

  stop(): void {
    // Intentionally inactive in Version 1.
  }
}

export const defaultHandTrackingPort: HandTrackingPort = new NoOpHandTrackingAdapter();
