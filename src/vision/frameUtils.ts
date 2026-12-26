import { NormalizedBoundingBox } from './interactionTypes';
import { computeMeanAbsDiff } from './powerPolicy';
import { computeSharpnessScore, rgbaToGrayscale, selectSharpestIndex } from './frameSharpness';

/**
 * Crops the detected product region (with modest padding) or the full frame into a JPEG data URL.
 * Used so only a single triggered snapshot is sent to Gemini rather than streaming every frame.
 */
export function captureFrameOrCropDataUrl(
  video: HTMLVideoElement,
  box?: NormalizedBoundingBox | null,
  maxDimension = 1024,
  quality = 0.88,
): string | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const vw = video.videoWidth;
  const vh = video.videoHeight;

  let sx = 0;
  let sy = 0;
  let sw = vw;
  let sh = vh;

  if (box) {
    const padX = box.width * 0.55;
    const padY = box.height * 0.55;
    const nx = Math.max(0, box.x - padX);
    const ny = Math.max(0, box.y - padY);
    const nw = Math.min(1 - nx, box.width + padX * 2);
    const nh = Math.min(1 - ny, box.height + padY * 2);
    // Only crop when the box covers a clear, reasonably sized subject; otherwise send the full
    // crisp frame so Gemini sees the complete label, wrapper, or hand-held item.
    if (nw >= 0.35 && nh >= 0.35 && (nw < 0.92 || nh < 0.92)) {
      sx = Math.round(nx * vw);
      sy = Math.round(ny * vh);
      sw = Math.round(nw * vw);
      sh = Math.round(nh * vh);
    }
  }

  const scale = Math.min(1, maxDimension / Math.max(sw, sh));
  const dw = Math.max(1, Math.round(sw * scale));
  const dh = Math.max(1, Math.round(sh * scale));

  const canvas = document.createElement('canvas');
  canvas.width = dw;
  canvas.height = dh;
  const ctx = canvas.getContext('2d');
  if (!ctx) return null;
  ctx.drawImage(video, sx, sy, sw, sh, 0, 0, dw, dh);
  return canvas.toDataURL('image/jpeg', quality);
}

const SHARP_PROBE_W = 128;
const SHARP_PROBE_H = 96;

/**
 * Samples a quick burst of 3 video frames (~160ms total) and returns the JPEG data URL
 * of whichever frame has the highest Laplacian edge sharpness — dramatically cutting
 * motion blur and autofocus-hunting errors on handheld food & wrapper scans.
 */
export async function captureSharpestFrameDataUrl(
  video: HTMLVideoElement,
  box?: NormalizedBoundingBox | null,
  maxDimension = 1024,
  quality = 0.88,
  samples = 2,
  intervalMs = 45,
): Promise<string | null> {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }

  const probeCanvas = document.createElement('canvas');
  probeCanvas.width = SHARP_PROBE_W;
  probeCanvas.height = SHARP_PROBE_H;
  const probeCtx = probeCanvas.getContext('2d', { willReadFrequently: true });
  if (!probeCtx) {
    return captureFrameOrCropDataUrl(video, box, maxDimension, quality);
  }

  const vw = video.videoWidth;
  const vh = video.videoHeight;
  const scale = Math.min(1, maxDimension / Math.max(vw, vh));
  const dw = Math.max(1, Math.round(vw * scale));
  const dh = Math.max(1, Math.round(vh * scale));

  const candidates: HTMLCanvasElement[] = [];
  const scores: number[] = [];

  for (let i = 0; i < samples; i++) {
    if (i > 0) {
      await new Promise((resolve) => window.setTimeout(resolve, intervalMs));
      if (video.readyState < 2 || video.videoWidth === 0) break;
    }

    const fullCanvas = document.createElement('canvas');
    fullCanvas.width = dw;
    fullCanvas.height = dh;
    const fullCtx = fullCanvas.getContext('2d');
    if (!fullCtx) continue;
    fullCtx.drawImage(video, 0, 0, vw, vh, 0, 0, dw, dh);

    probeCtx.drawImage(fullCanvas, 0, 0, SHARP_PROBE_W, SHARP_PROBE_H);
    const rgba = probeCtx.getImageData(0, 0, SHARP_PROBE_W, SHARP_PROBE_H).data;
    const gray = rgbaToGrayscale(rgba, SHARP_PROBE_W, SHARP_PROBE_H);
    scores.push(computeSharpnessScore(gray, SHARP_PROBE_W, SHARP_PROBE_H));
    candidates.push(fullCanvas);
  }

  if (candidates.length === 0) {
    return captureFrameOrCropDataUrl(video, box, maxDimension, quality);
  }
  const bestIdx = selectSharpestIndex(scores);
  return candidates[bestIdx].toDataURL('image/jpeg', quality);
}

const PROBE_W = 32;
const PROBE_H = 18;
const PROBE_COUNT = PROBE_W * PROBE_H;

let cachedProbeCanvas: HTMLCanvasElement | null = null;
let cachedProbeCtx: CanvasRenderingContext2D | null = null;
let prevGrayBuffer: Uint8Array | null = null;
let currGrayBuffer: Uint8Array | null = null;

export interface FrameProbeResult {
  luminance: number;
  motionScore: number;
}

export function resetMotionProbe(): void {
  prevGrayBuffer = null;
}

/**
 * Returns a fresh copy of the most recently sampled 32x18 grayscale buffer
 * so the scanner can detect when one food item is swapped for another (e.g. apple -> guava).
 */
export function snapshotLatestGrayFrame(): Uint8Array | null {
  return prevGrayBuffer ? new Uint8Array(prevGrayBuffer) : null;
}

export function getLatestGrayFrame(): Uint8Array | null {
  return prevGrayBuffer;
}

/**
 * Samples a tiny 32x18 downscaled frame to estimate both mean perceived brightness (0..255)
 * and mean absolute motion delta against the prior probe frame. Reuses cached canvas & typed
 * arrays so motion-gating costs ~0.04 ms CPU and zero GPU memory.
 */
export function sampleFrameMotionAndLuminance(video: HTMLVideoElement): FrameProbeResult | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }
  if (!cachedProbeCanvas) {
    cachedProbeCanvas = document.createElement('canvas');
    cachedProbeCanvas.width = PROBE_W;
    cachedProbeCanvas.height = PROBE_H;
    cachedProbeCtx = cachedProbeCanvas.getContext('2d', { willReadFrequently: true });
  }
  if (!cachedProbeCtx) return null;
  if (!currGrayBuffer) {
    currGrayBuffer = new Uint8Array(PROBE_COUNT);
  }

  cachedProbeCtx.drawImage(video, 0, 0, PROBE_W, PROBE_H);
  const pixels = cachedProbeCtx.getImageData(0, 0, PROBE_W, PROBE_H).data;

  let sum = 0;
  for (let p = 0, i = 0; p < PROBE_COUNT; p++, i += 4) {
    const gray = Math.round(0.299 * pixels[i] + 0.587 * pixels[i + 1] + 0.114 * pixels[i + 2]);
    currGrayBuffer[p] = gray;
    sum += gray;
  }

  const motionScore = computeMeanAbsDiff(prevGrayBuffer, currGrayBuffer);
  if (!prevGrayBuffer) {
    prevGrayBuffer = new Uint8Array(PROBE_COUNT);
  }
  // Swap buffers with zero heap allocations
  const tmp = prevGrayBuffer;
  prevGrayBuffer = currGrayBuffer;
  currGrayBuffer = tmp;

  return {
    luminance: Math.round(sum / PROBE_COUNT),
    motionScore,
  };
}

/**
 * Convenience wrapper returning only mean perceived brightness (0..255).
 */
export function estimateFrameLuminance(video: HTMLVideoElement): number | null {
  return sampleFrameMotionAndLuminance(video)?.luminance ?? null;
}

let cachedDetectCanvas: HTMLCanvasElement | null = null;
let cachedDetectCtx: CanvasRenderingContext2D | null = null;

/**
 * Draws the live video into a compact reusable offscreen canvas (~320px wide) so
 * MediaPipe HandLandmarker and COCO-SSD run 5–10x faster during busy video calls,
 * while Gemini Vision still receives the full-resolution frame directly from <video>.
 */
export function drawCompactDetectionFrame(
  video: HTMLVideoElement,
  maxWidth = 320,
): HTMLCanvasElement | null {
  if (video.readyState < 2 || video.videoWidth === 0 || video.videoHeight === 0) {
    return null;
  }
  const scale = Math.min(1, maxWidth / video.videoWidth);
  const dw = Math.max(1, Math.round(video.videoWidth * scale));
  const dh = Math.max(1, Math.round(video.videoHeight * scale));
  if (!cachedDetectCanvas) {
    cachedDetectCanvas = document.createElement('canvas');
  }
  if (cachedDetectCanvas.width !== dw || cachedDetectCanvas.height !== dh) {
    cachedDetectCanvas.width = dw;
    cachedDetectCanvas.height = dh;
    cachedDetectCtx = cachedDetectCanvas.getContext('2d');
  }
  if (!cachedDetectCtx) {
    cachedDetectCtx = cachedDetectCanvas.getContext('2d');
  }
  if (!cachedDetectCtx) return null;
  cachedDetectCtx.drawImage(video, 0, 0, dw, dh);
  return cachedDetectCanvas;
}

