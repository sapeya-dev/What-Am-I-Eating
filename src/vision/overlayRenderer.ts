import { getBoxCenter, getPalmCenter } from './interactionStateMachine';
import {
  DetectedFoodObject,
  HAND_SKELETON_CONNECTIONS,
  InteractionDebugMetrics,
  TrackedHand,
} from './interactionTypes';

export interface OverlayRenderParams {
  canvas: HTMLCanvasElement;
  videoWidth: number;
  videoHeight: number;
  hands: TrackedHand[];
  foods: DetectedFoodObject[];
  metrics: InteractionDebugMetrics;
  showSkeleton: boolean;
  showBoxes: boolean;
  showDistanceLine: boolean;
}

const FINGERTIP_SET = new Set([4, 8, 12, 16, 20]);

/**
 * Renders live MediaPipe 21-landmark skeletons, food bounding boxes, active target locks,
 * and hand-to-food distance vectors on a synchronized canvas overlay.
 */
export function renderDetectionOverlay({
  canvas,
  videoWidth,
  videoHeight,
  hands,
  foods,
  metrics,
  showSkeleton,
  showBoxes,
  showDistanceLine,
}: OverlayRenderParams): void {
  if (videoWidth <= 0 || videoHeight <= 0) return;

  if (canvas.width !== videoWidth || canvas.height !== videoHeight) {
    canvas.width = videoWidth;
    canvas.height = videoHeight;
  }

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!showBoxes && !showDistanceLine && !showSkeleton) return;

  // 1. Food object bounding boxes
  if (showBoxes) {
    for (const food of foods) {
      const isTarget = metrics.targetProduct?.id === food.id;
      const isAlertState =
        isTarget &&
        (metrics.state === 'HAND_GRASPING_PRODUCT' ||
          metrics.state === 'PRODUCT_PICKED_UP' ||
          metrics.state === 'ALERT_TRIGGERED');

      const x = food.box.x * canvas.width;
      const y = food.box.y * canvas.height;
      const w = food.box.width * canvas.width;
      const h = food.box.height * canvas.height;

      ctx.strokeStyle = isAlertState ? '#dc2626' : isTarget ? '#0f766e' : '#38bdf8';
      ctx.lineWidth = isTarget ? 3 : 2;
      ctx.strokeRect(x, y, w, h);

      const label = `${food.displayLabel} ${Math.round(food.confidence * 100)}%`;
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      const textWidth = ctx.measureText(label).width;
      const pillH = 22;
      const pillY = y >= pillH + 2 ? y - pillH - 2 : y + 2;

      ctx.fillStyle = isAlertState ? '#991b1b' : isTarget ? '#0f766e' : '#0f172a';
      ctx.fillRect(x, pillY, textWidth + 12, pillH);
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, x + 6, pillY + 15);
    }
  }

  // 2. Hand-to-food distance line
  if (
    showDistanceLine &&
    metrics.targetProduct &&
    metrics.activeHandIndex !== null &&
    hands[metrics.activeHandIndex]
  ) {
    const activeHand = hands[metrics.activeHandIndex];
    const palm = getPalmCenter(activeHand.landmarks);
    const center = getBoxCenter(metrics.targetProduct.box);

    ctx.save();
    ctx.setLineDash([6, 4]);
    ctx.strokeStyle = metrics.state === 'ALERT_TRIGGERED' ? '#dc2626' : '#f59e0b';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(palm.x * canvas.width, palm.y * canvas.height);
    ctx.lineTo(center.x * canvas.width, center.y * canvas.height);
    ctx.stroke();
    ctx.restore();

    if (metrics.handToFoodDistance !== null) {
      const mx = ((palm.x + center.x) / 2) * canvas.width;
      const my = ((palm.y + center.y) / 2) * canvas.height;
      const text = `d=${metrics.handToFoodDistance.toFixed(3)}`;
      ctx.font = '600 12px "IBM Plex Mono", monospace';
      const tw = ctx.measureText(text).width;
      ctx.fillStyle = 'rgba(19, 32, 28, 0.85)';
      ctx.fillRect(mx - tw / 2 - 5, my - 10, tw + 10, 20);
      ctx.fillStyle = '#fef3c7';
      ctx.fillText(text, mx - tw / 2, my + 4);
    }
  }

  // 3. Hand 21-landmark skeleton overlays (up to 2 hands)
  if (showSkeleton) {
    for (const hand of hands) {
      ctx.strokeStyle = '#2dd4bf';
      ctx.lineWidth = 2.2;
      for (const [startIdx, endIdx] of HAND_SKELETON_CONNECTIONS) {
        const a = hand.landmarks[startIdx];
        const b = hand.landmarks[endIdx];
        if (!a || !b) continue;
        ctx.beginPath();
        ctx.moveTo(a.x * canvas.width, a.y * canvas.height);
        ctx.lineTo(b.x * canvas.width, b.y * canvas.height);
        ctx.stroke();
      }

      for (let idx = 0; idx < hand.landmarks.length; idx++) {
        const lm = hand.landmarks[idx];
        const px = lm.x * canvas.width;
        const py = lm.y * canvas.height;
        const isTip = FINGERTIP_SET.has(idx);
        const isWrist = idx === 0;

        ctx.beginPath();
        ctx.arc(px, py, isTip ? 5 : isWrist ? 6 : 3, 0, Math.PI * 2);
        ctx.fillStyle = isTip ? '#f59e0b' : isWrist ? '#ffffff' : '#0f766e';
        ctx.fill();
        ctx.strokeStyle = '#13201c';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }
  }
}
