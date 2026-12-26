import { useCallback, useEffect, useRef, useState } from 'react';
import { createFoodObjectDetector, FoodObjectDetectorPort } from '../vision/foodObjectDetector';
import {
  captureFrameOrCropDataUrl,
  captureSharpestFrameDataUrl,
  drawCompactDetectionFrame,
  getLatestGrayFrame,
  resetMotionProbe,
  sampleFrameMotionAndLuminance,
  snapshotLatestGrayFrame,
} from '../vision/frameUtils';
import { HandFoodInteractionMachine } from '../vision/interactionStateMachine';
import {
  CaptureProgressState,
  CLOSE_UP_HOLD_MS,
  computeCaptureProgress,
  HAND_ITEM_HOLD_MS,
  INITIAL_CAPTURE_PROGRESS,
  SWAP_COOLDOWN_MS,
} from '../vision/captureProgress';
import {
  DetectedFoodObject,
  InteractionDebugMetrics,
  TrackedHand,
} from '../vision/interactionTypes';
import { MediaPipeHandLandmarkerService, ModelStatus } from '../vision/mediapipeHandLandmarker';
import { renderDetectionOverlay } from '../vision/overlayRenderer';
import {
  computeAdaptiveTickDelay,
  computeMeanAbsDiff,
  evaluateActivityGate,
  loadPowerMode,
  POWER_PROFILES,
  PowerMode,
  savePowerMode,
} from '../vision/powerPolicy';

export type LiveCameraState = 'idle' | 'requesting' | 'active' | 'denied' | 'unavailable' | 'error';

const INITIAL_METRICS: InteractionDebugMetrics = {
  state: 'IDLE',
  activeHandIndex: null,
  targetProduct: null,
  handToFoodDistance: null,
  fingerCurl: null,
  handPosture: null,
  handVelocity: 0,
  boxMovement: 0,
  detectionConfidence: null,
  framesInCurrentState: 0,
  timeToTriggerMs: null,
  cooldownRemainingMs: 0,
  graspLocked: false,
  paused: false,
  shouldTriggerAlert: false,
  triggerReason: null,
  lastTransitionAtMs: 0,
};

interface UseAutoFoodInteractionOptions {
  onGraspTriggered?: (payload: {
    targetProduct: DetectedFoodObject | null;
    croppedImageDataUrl: string | null;
    metrics: InteractionDebugMetrics;
  }) => void;
  onUserGesture?: () => void;
  showSkeleton?: boolean;
  showBoxes?: boolean;
  showDistanceLine?: boolean;
  /** Also trigger on high-confidence close-up food held >= 1.4s when hand is occluded behind item. */
  autoFocusSpeak?: boolean;
  /** Suppresses new automatic triggers while a scan is analyzing, speaking, or cooling down after a result. */
  suppressAutoTrigger?: boolean;
}

/**
 * Battery-engineered live hand-to-food coordinator:
 * - Defaults to Eco mode (480x360 @ 10–12fps, MediaPipe CPU delegate to avoid dual WebGL GPU drain).
 * - Zero-GPU 32x18 motion-probe gates both ML models completely when the scene is static.
 * - Adaptive duty-cycle cap prevents thermal runaway and keeps phones cool.
 * - Stops the physical camera stream immediately on Pause, tab hide, or inactivity auto-sleep.
 */
export function useAutoFoodInteraction(options: UseAutoFoodInteractionOptions = {}) {
  const {
    onGraspTriggered,
    onUserGesture,
    showSkeleton = true,
    showBoxes = true,
    showDistanceLine = true,
    autoFocusSpeak = true,
    suppressAutoTrigger = false,
  } = options;

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const timerRef = useRef<number | null>(null);
  const activeRef = useRef(false);
  const pausedRef = useRef(false);

  const handServiceRef = useRef<MediaPipeHandLandmarkerService | null>(null);
  const foodDetectorRef = useRef<FoodObjectDetectorPort | null>(null);
  const machineRef = useRef<HandFoodInteractionMachine>(new HandFoodInteractionMachine());

  const latestHandsRef = useRef<TrackedHand[]>([]);
  const latestFoodsRef = useRef<DetectedFoodObject[]>([]);
  const lastFoodInferMsRef = useRef(0);
  const lastActivityMsRef = useRef(0);
  const lastUiSyncMsRef = useRef(0);
  const lastLumaSyncMsRef = useRef(0);
  const lastOverlaySignatureRef = useRef<string>('');
  const foodBusyRef = useRef(false);
  const mlSleepingRef = useRef(false);
  const focusFoodIdRef = useRef<string | null>(null);
  const focusStartMsRef = useRef<number | null>(null);
  const focusMissedAtMsRef = useRef<number | null>(null);
  const handHoldStartMsRef = useRef<number | null>(null);
  const handMissedAtMsRef = useRef<number | null>(null);
  const steadySceneStartMsRef = useRef<number | null>(null);
  const sceneMotionSeenRef = useRef<boolean>(false);
  const lastAlertAtMsRef = useRef<number>(0);
  const lastAlertFoodIdRef = useRef<string | null>(null);
  const lastAlertGrayRef = useRef<Uint8Array | null>(null);
  const autoFocusSpeakRef = useRef(autoFocusSpeak);
  const suppressAutoTriggerRef = useRef(suppressAutoTrigger);
  useEffect(() => {
    autoFocusSpeakRef.current = autoFocusSpeak;
  }, [autoFocusSpeak]);
  useEffect(() => {
    suppressAutoTriggerRef.current = suppressAutoTrigger;
  }, [suppressAutoTrigger]);

  const [powerMode, setPowerModeState] = useState<PowerMode>(() =>
    typeof window !== 'undefined' ? loadPowerMode() : 'eco',
  );
  const powerModeRef = useRef<PowerMode>(powerMode);

  const onGraspTriggeredRef = useRef(onGraspTriggered);
  const onUserGestureRef = useRef(onUserGesture);
  const overlayFlagsRef = useRef({ showSkeleton, showBoxes, showDistanceLine });
  useEffect(() => {
    onGraspTriggeredRef.current = onGraspTriggered;
  }, [onGraspTriggered]);
  useEffect(() => {
    onUserGestureRef.current = onUserGesture;
  }, [onUserGesture]);
  useEffect(() => {
    overlayFlagsRef.current = { showSkeleton, showBoxes, showDistanceLine };
    lastOverlaySignatureRef.current = '';
  }, [showSkeleton, showBoxes, showDistanceLine]);

  const [cameraState, setCameraState] = useState<LiveCameraState>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [sleepReason, setSleepReason] = useState<string | null>(null);
  const [mlSleeping, setMlSleeping] = useState(false);
  const [handModelStatus, setHandModelStatus] = useState<{ status: ModelStatus; error: string | null }>({
    status: 'idle',
    error: null,
  });
  const [foodModelStatus, setFoodModelStatus] = useState<{ status: ModelStatus; error: string | null }>({
    status: 'idle',
    error: null,
  });
  const [detectorModelName, setDetectorModelName] = useState<string>('COCO-SSD (lite_mobilenet_v2)');
  const [paused, setPaused] = useState(false);
  const [metrics, setMetrics] = useState<InteractionDebugMetrics>(INITIAL_METRICS);
  const [captureProgress, setCaptureProgress] =
    useState<CaptureProgressState>(INITIAL_CAPTURE_PROGRESS);
  const lastCaptureProgressRef = useRef<CaptureProgressState>(INITIAL_CAPTURE_PROGRESS);
  const [handCount, setHandCount] = useState(0);
  const [foodCount, setFoodCount] = useState(0);
  const [lowLightWarning, setLowLightWarning] = useState(false);
  const [luminance, setLuminance] = useState<number | null>(null);

  const clearTimer = useCallback(() => {
    if (timerRef.current !== null) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  }, []);

  const releaseCameraTracks = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.pause();
      videoRef.current.srcObject = null;
    }
  }, []);

  const stop = useCallback(() => {
    activeRef.current = false;
    clearTimer();
    releaseCameraTracks();
    resetMotionProbe();
    if (canvasRef.current) {
      const ctx = canvasRef.current.getContext('2d');
      ctx?.clearRect(0, 0, canvasRef.current.width, canvasRef.current.height);
    }
    latestHandsRef.current = [];
    latestFoodsRef.current = [];
    lastOverlaySignatureRef.current = '';
    foodBusyRef.current = false;
    mlSleepingRef.current = false;
    focusFoodIdRef.current = null;
    focusStartMsRef.current = null;
    focusMissedAtMsRef.current = null;
    handHoldStartMsRef.current = null;
    handMissedAtMsRef.current = null;
    steadySceneStartMsRef.current = null;
    sceneMotionSeenRef.current = false;
    lastAlertAtMsRef.current = 0;
    lastAlertFoodIdRef.current = null;
    lastAlertGrayRef.current = null;
    setMlSleeping(false);
    setHandCount(0);
    setFoodCount(0);
    lastCaptureProgressRef.current = INITIAL_CAPTURE_PROGRESS;
    setCaptureProgress(INITIAL_CAPTURE_PROGRESS);
    setCameraState('idle');
  }, [clearTimer, releaseCameraTracks]);

  const disposeModels = useCallback(() => {
    stop();
    handServiceRef.current?.dispose();
    handServiceRef.current = null;
    foodDetectorRef.current?.dispose();
    foodDetectorRef.current = null;
    setHandModelStatus({ status: 'idle', error: null });
    setFoodModelStatus({ status: 'idle', error: null });
  }, [stop]);

  const start = useCallback(async () => {
    onUserGestureRef.current?.();
    setCameraError(null);
    setSleepReason(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraState('unavailable');
      setCameraError(
        'Live camera preview is not supported in this browser. Use Manual Scan photo upload or Open Food Facts search instead.',
      );
      return;
    }

    const profile = POWER_PROFILES[powerModeRef.current];
    setCameraState('requesting');
    try {
      stop();
      // Keep camera resolution & fps tight so mobile ISP + video decode draw far less power.
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: profile.cameraWidth, max: profile.cameraWidth + 160 },
          height: { ideal: profile.cameraHeight, max: profile.cameraHeight + 120 },
          frameRate: { ideal: profile.cameraIdealFps, max: profile.cameraMaxFps },
        },
        audio: false,
      });

      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }

      const videoTrack = stream.getVideoTracks()[0];
      if (videoTrack) {
        // Request continuous autofocus on mobile cameras that support it so labels stay sharp.
        try {
          const caps = videoTrack.getCapabilities?.() as MediaTrackCapabilities & { focusMode?: string[] };
          if (caps?.focusMode?.includes('continuous')) {
            await videoTrack.applyConstraints({
              advanced: [{ focusMode: 'continuous' } as MediaTrackConstraintSet],
            });
          }
        } catch {
          // Ignore unsupported focusMode constraint gracefully.
        }
        videoTrack.onended = () => {
          setCameraError('Camera stream ended unexpectedly. Tap Start Auto Detection to resume.');
          stop();
        };
      }

      setCameraState('active');
      activeRef.current = true;
      pausedRef.current = false;
      machineRef.current.setPaused(false);
      setPaused(false);
      lastActivityMsRef.current = performance.now();
      lastFoodInferMsRef.current = 0;
      resetMotionProbe();

      if (!handServiceRef.current) {
        handServiceRef.current = new MediaPipeHandLandmarkerService();
      }
      if (!foodDetectorRef.current) {
        foodDetectorRef.current = createFoodObjectDetector();
        setDetectorModelName(foodDetectorRef.current.modelName);
      }

      setHandModelStatus({ status: 'loading', error: null });
      setFoodModelStatus({ status: 'loading', error: null });

      void handServiceRef.current.initialize(profile.handDelegate).then(() => {
        if (handServiceRef.current) {
          setHandModelStatus(handServiceRef.current.getStatus());
        }
      });

      void foodDetectorRef.current.initialize().then(() => {
        if (foodDetectorRef.current) {
          setFoodModelStatus(foodDetectorRef.current.getStatus());
        }
      });

      const scheduleNext = (delayMs: number) => {
        if (!activeRef.current) return;
        clearTimer();
        timerRef.current = window.setTimeout(runStep, delayMs);
      };

      const runStep = () => {
        if (!activeRef.current) return;

        // Hard-stop the camera sensor if paused or tab is hidden to eliminate background battery drain.
        if (pausedRef.current || document.hidden) {
          const reason = document.hidden
            ? 'Camera stopped while app was in background to save battery. Tap Start Auto Detection to resume.'
            : 'Detection paused and camera released to save battery. Tap Resume to continue.';
          setSleepReason(reason);
          stop();
          return;
        }

        const activeProfile = POWER_PROFILES[powerModeRef.current];
        const stepStart = performance.now();
        const video = videoRef.current;
        let nextBaseDelay = activeProfile.handTickMs;

        if (video && video.readyState >= 2 && video.videoWidth > 0) {
          // Ultra-cheap 32x18 CPU probe: measures brightness + frame motion to gate ML completely when static.
          const probe = sampleFrameMotionAndLuminance(video);
          const motionScore = probe?.motionScore ?? 255;

          const gate = evaluateActivityGate({
            nowMs: stepStart,
            lastActivityMs: lastActivityMsRef.current,
            motionScore,
            hasHand: latestHandsRef.current.length > 0,
            hasTargetOrFood: latestFoodsRef.current.length > 0,
            profile: activeProfile,
          });
          lastActivityMsRef.current = gate.nextLastActivityMs;
          nextBaseDelay = gate.recommendedDelayMs;

          if (gate.shouldAutoSleep) {
            setSleepReason(
              `Camera auto-stopped after ${Math.round(activeProfile.autoSleepMs / 1000)}s of inactivity to protect battery. Tap Start Auto Detection to resume.`,
            );
            stop();
            return;
          }

          if (mlSleepingRef.current !== !gate.awake) {
            mlSleepingRef.current = !gate.awake;
            setMlSleeping(!gate.awake);
          }

          if (probe && stepStart - lastLumaSyncMsRef.current >= 3000) {
            lastLumaSyncMsRef.current = stepStart;
            setLuminance(probe.luminance);
            setLowLightWarning(probe.luminance < 45);
          }

          // When scene is static and nothing is tracked, skip BOTH heavy ML models entirely!
          if (!gate.awake) {
            scheduleNext(activeProfile.idleTickMs);
            return;
          }

          // Draw compact 320px proxy once per awake tick so COCO-SSD and MediaPipe stay blazing fast
          // even during video calls, while Gemini still gets crisp full-res frames from <video>.
          const detectFrame = drawCompactDetectionFrame(video, 320) ?? video;

          // Cooperative turn: run food detector OR hand detector — never both on the same frame!
          const handVisible = latestHandsRef.current.length > 0;
          const foodInterval = handVisible
            ? activeProfile.foodIntervalHandPresentMs
            : activeProfile.foodIntervalIdleMs;
          const shouldRunFood =
            !foodBusyRef.current &&
            stepStart - lastFoodInferMsRef.current >= foodInterval &&
            foodDetectorRef.current &&
            foodDetectorRef.current.getStatus().status === 'ready';

          let launchedFood = false;
          if (shouldRunFood && foodDetectorRef.current) {
            launchedFood = true;
            foodBusyRef.current = true;
            lastFoodInferMsRef.current = stepStart;
            const detector = foodDetectorRef.current;
            void Promise.race([
              detector.detect(detectFrame, stepStart),
              new Promise<DetectedFoodObject[]>((resolve) =>
                window.setTimeout(() => resolve([]), 3_500),
              ),
            ])
              .then((detected) => {
                if (detected.length > 0) {
                  latestFoodsRef.current = detected;
                  lastActivityMsRef.current = performance.now();
                } else {
                  const maxAgeMs =
                    latestHandsRef.current.length > 0 ? activeProfile.foodOcclusionGraceMs : 550;
                  latestFoodsRef.current = latestFoodsRef.current.filter(
                    (f) => stepStart - f.timestampMs <= maxAgeMs,
                  );
                }
              })
              .catch(() => undefined)
              .finally(() => {
                foodBusyRef.current = false;
              });
          }

          if (
            !launchedFood &&
            handServiceRef.current &&
            handServiceRef.current.getStatus().status === 'ready'
          ) {
            const hands = handServiceRef.current.detect(detectFrame, stepStart);
            latestHandsRef.current = hands;
            if (hands.length > 0) {
              lastActivityMsRef.current = stepStart;
            }
          }

          const nextMetrics = machineRef.current.update({
            timestampMs: stepStart,
            hands: latestHandsRef.current,
            foods: latestFoodsRef.current,
          });

          // Coarser quantization (0.025) prevents tiny camera noise jitter from redrawing canvas every tick.
          const q = (n: number) => Math.round(n * 40);
          const signature = [
            latestHandsRef.current.length,
            latestHandsRef.current[0] ? `${q(latestHandsRef.current[0].wrist.x)},${q(latestHandsRef.current[0].wrist.y)}` : '',
            latestFoodsRef.current.map((f) => `${f.id}:${q(f.box.x)},${q(f.box.y)}`).join(','),
            nextMetrics.state,
            nextMetrics.targetProduct?.id ?? '',
          ].join('|');

          if (canvasRef.current && signature !== lastOverlaySignatureRef.current) {
            lastOverlaySignatureRef.current = signature;
            renderDetectionOverlay({
              canvas: canvasRef.current,
              videoWidth: video.videoWidth,
              videoHeight: video.videoHeight,
              hands: latestHandsRef.current,
              foods: latestFoodsRef.current,
              metrics: nextMetrics,
              ...overlayFlagsRef.current,
            });
          }

          // Trigger single cropped Gemini call on sustained hand grasp/hold/pickup OR close-up food focus
          // (e.g. holding an apple close with your hand hidden behind it). Never fakes hand landmarks.
          let focusTriggered = false;
          const topFood =
            latestFoodsRef.current.length > 0
              ? [...latestFoodsRef.current].sort((a, b) => b.confidence - a.confidence)[0]
              : null;

          // If the user swaps one item for another after cooldown AND we're not busy analyzing/speaking,
          // unlock automatically only when a real food box or hand-held item is present.
          const sinceLastAlertMs = stepStart - lastAlertAtMsRef.current;
          const latestGray = getLatestGrayFrame();
          const visualSwapDiff =
            lastAlertGrayRef.current && latestGray
              ? computeMeanAbsDiff(lastAlertGrayRef.current, latestGray)
              : 0;
          const isNewItemOrSwap =
            !suppressAutoTriggerRef.current &&
            sinceLastAlertMs >= SWAP_COOLDOWN_MS &&
            ((topFood !== null &&
              (visualSwapDiff >= 24 ||
                (lastAlertFoodIdRef.current !== null &&
                  topFood.id !== lastAlertFoodIdRef.current &&
                  visualSwapDiff >= 12))) ||
              (latestHandsRef.current.length > 0 && visualSwapDiff >= 28));

          if ((nextMetrics.graspLocked || nextMetrics.cooldownRemainingMs > 0) && isNewItemOrSwap) {
            machineRef.current.reset();
            nextMetrics.graspLocked = false;
            nextMetrics.cooldownRemainingMs = 0;
            lastAlertFoodIdRef.current = null;
            lastAlertGrayRef.current = null;
            handHoldStartMsRef.current = null;
            steadySceneStartMsRef.current = null;
            sceneMotionSeenRef.current = false;
          }

          const unlockedForAutoCapture =
            autoFocusSpeakRef.current &&
            !suppressAutoTriggerRef.current &&
            !nextMetrics.graspLocked &&
            nextMetrics.cooldownRemainingMs <= 0 &&
            !nextMetrics.shouldTriggerAlert;

          // Path 1: COCO-SSD food held close enough (relaxed thresholds + 550ms flicker grace so
          // a single dropped frame never resets progress from 85% back to 0%).
          const topArea = topFood ? topFood.box.width * topFood.box.height : 0;
          const isCloseUpFood =
            unlockedForAutoCapture &&
            topFood !== null &&
            topFood.confidence >= 0.38 &&
            topArea >= 0.04;

          let focusElapsedMs = 0;
          if (isCloseUpFood && topFood) {
            focusMissedAtMsRef.current = null;
            if (focusFoodIdRef.current !== topFood.id) {
              focusFoodIdRef.current = topFood.id;
              focusStartMsRef.current = stepStart;
              focusElapsedMs = 1;
            } else if (focusStartMsRef.current !== null) {
              focusElapsedMs = stepStart - focusStartMsRef.current;
              if (focusElapsedMs >= CLOSE_UP_HOLD_MS) {
                focusTriggered = true;
                focusStartMsRef.current = null;
                focusMissedAtMsRef.current = null;
                handHoldStartMsRef.current = null;
                handMissedAtMsRef.current = null;
                steadySceneStartMsRef.current = null;
                sceneMotionSeenRef.current = false;
                focusElapsedMs = CLOSE_UP_HOLD_MS;
                const focusMetrics = machineRef.current.manualOverride(stepStart, topFood);
                const reason = `Close-up food focus (${Math.round(topFood.confidence * 100)}% ${topFood.rawLabel}).`;
                lastActivityMsRef.current = stepStart;
                lastAlertAtMsRef.current = stepStart;
                lastAlertFoodIdRef.current = topFood.id;
                lastAlertGrayRef.current = snapshotLatestGrayFrame();
                void captureSharpestFrameDataUrl(video, null, 1024, 0.88).then((frame) => {
                  const finalFrame = frame ?? captureFrameOrCropDataUrl(video, null, 1024, 0.88);
                  onGraspTriggeredRef.current?.({
                    targetProduct: topFood,
                    croppedImageDataUrl: finalFrame,
                    metrics: { ...focusMetrics, triggerReason: reason },
                  });
                });
                lastUiSyncMsRef.current = stepStart;
                setMetrics({ ...focusMetrics, triggerReason: reason });
                setHandCount(latestHandsRef.current.length);
                setFoodCount(latestFoodsRef.current.length);
              }
            }
          } else if (unlockedForAutoCapture && focusStartMsRef.current !== null) {
            if (focusMissedAtMsRef.current === null) {
              focusMissedAtMsRef.current = stepStart;
              focusElapsedMs = stepStart - focusStartMsRef.current;
            } else if (stepStart - focusMissedAtMsRef.current < 550) {
              focusElapsedMs = stepStart - focusStartMsRef.current;
            } else {
              focusFoodIdRef.current = null;
              focusStartMsRef.current = null;
              focusMissedAtMsRef.current = null;
            }
          } else {
            focusFoodIdRef.current = null;
            focusStartMsRef.current = null;
            focusMissedAtMsRef.current = null;
          }

          // Path 3: Hand visible holding ANY wrapped item (Amul chocolate cover, chips, biscuit packet, etc.)
          // even when COCO-SSD has no matching food class. Includes 550ms single-frame flicker grace!
          let handHoldElapsedMs = 0;
          if (!focusTriggered && unlockedForAutoCapture && latestHandsRef.current.length > 0 && topFood === null) {
            handMissedAtMsRef.current = null;
            if (handHoldStartMsRef.current === null) {
              handHoldStartMsRef.current = stepStart;
              handHoldElapsedMs = 1;
            } else {
              handHoldElapsedMs = stepStart - handHoldStartMsRef.current;
              if (handHoldElapsedMs >= HAND_ITEM_HOLD_MS) {
                focusTriggered = true;
                handHoldStartMsRef.current = null;
                handMissedAtMsRef.current = null;
                steadySceneStartMsRef.current = null;
                sceneMotionSeenRef.current = false;
                handHoldElapsedMs = HAND_ITEM_HOLD_MS;
                const holdMetrics = machineRef.current.manualOverride(stepStart, null);
                lastActivityMsRef.current = stepStart;
                lastAlertAtMsRef.current = stepStart;
                lastAlertFoodIdRef.current = null;
                lastAlertGrayRef.current = snapshotLatestGrayFrame();
                void captureSharpestFrameDataUrl(video, null, 1024, 0.88).then((frame) => {
                  const finalFrame = frame ?? captureFrameOrCropDataUrl(video, null, 1024, 0.88);
                  onGraspTriggeredRef.current?.({
                    targetProduct: null,
                    croppedImageDataUrl: finalFrame,
                    metrics: {
                      ...holdMetrics,
                      triggerReason: 'Hand holding wrapped item/packet steady — sharpest frame sent.',
                    },
                  });
                });
                lastUiSyncMsRef.current = stepStart;
                setMetrics({
                  ...holdMetrics,
                  triggerReason: 'Hand holding item steady (sharpest frame capture).',
                });
                setHandCount(latestHandsRef.current.length);
                setFoodCount(latestFoodsRef.current.length);
              }
            }
          } else if (
            !focusTriggered &&
            unlockedForAutoCapture &&
            topFood === null &&
            handHoldStartMsRef.current !== null
          ) {
            if (handMissedAtMsRef.current === null) {
              handMissedAtMsRef.current = stepStart;
              handHoldElapsedMs = stepStart - handHoldStartMsRef.current;
            } else if (stepStart - handMissedAtMsRef.current < 550) {
              handHoldElapsedMs = stepStart - handHoldStartMsRef.current;
            } else {
              handHoldStartMsRef.current = null;
              handMissedAtMsRef.current = null;
            }
          } else {
            handHoldStartMsRef.current = null;
            handMissedAtMsRef.current = null;
          }

          // Disabled bare empty-scene/face auto-capture (when BOTH topFood === null AND handCount === 0):
          // Prevents scanning the user's face after normal head movement and interrupting valid results
          // with "No food detected". Users can hold ANY wrapped item in hand (Path 3) or tap Scan now.
          const steadySceneElapsedMs = 0;
          steadySceneStartMsRef.current = null;
          sceneMotionSeenRef.current = false;

          if (nextMetrics.shouldTriggerAlert && !suppressAutoTriggerRef.current) {
            lastActivityMsRef.current = stepStart;
            lastAlertAtMsRef.current = stepStart;
            lastAlertFoodIdRef.current = nextMetrics.targetProduct?.id ?? null;
            lastAlertGrayRef.current = snapshotLatestGrayFrame();
            focusFoodIdRef.current = null;
            focusStartMsRef.current = null;
            handHoldStartMsRef.current = null;
            steadySceneStartMsRef.current = null;
            sceneMotionSeenRef.current = false;
            const targetProduct = nextMetrics.targetProduct;
            void captureSharpestFrameDataUrl(video, null, 1024, 0.88).then((frame) => {
              const finalFrame = frame ?? captureFrameOrCropDataUrl(video, null, 1024, 0.88);
              onGraspTriggeredRef.current?.({
                targetProduct,
                croppedImageDataUrl: finalFrame,
                metrics: nextMetrics,
              });
            });
          }

          const nextProgress = computeCaptureProgress({
            interactionState: focusTriggered ? 'ALERT_TRIGGERED' : nextMetrics.state,
            targetLabel: nextMetrics.targetProduct?.displayLabel ?? topFood?.displayLabel ?? null,
            foodCount: latestFoodsRef.current.length,
            handCount: latestHandsRef.current.length,
            topFoodConfidence: topFood?.confidence ?? null,
            topFoodArea: topArea,
            focusElapsedMs,
            handHoldElapsedMs,
            steadySceneElapsedMs,
            stateHoldMs: nextMetrics.stateHoldMs ?? 0,
            graspLocked: focusTriggered || nextMetrics.graspLocked,
            cooldownRemainingMs: nextMetrics.cooldownRemainingMs,
          });
          const prevProg = lastCaptureProgressRef.current;
          if (
            nextProgress.phase !== prevProg.phase ||
            nextProgress.targetLabel !== prevProg.targetLabel ||
            Math.abs(nextProgress.percent - prevProg.percent) >= 4 ||
            nextProgress.percent === 0 ||
            nextProgress.percent === 100
          ) {
            lastCaptureProgressRef.current = nextProgress;
            setCaptureProgress(nextProgress);
          }

          if (
            !focusTriggered &&
            (stepStart - lastUiSyncMsRef.current >= activeProfile.uiSyncIntervalMs ||
              nextMetrics.shouldTriggerAlert)
          ) {
            lastUiSyncMsRef.current = stepStart;
            setMetrics(nextMetrics);
            setHandCount(latestHandsRef.current.length);
            setFoodCount(latestFoodsRef.current.length);
          }
        }

        const elapsed = performance.now() - stepStart;
        scheduleNext(computeAdaptiveTickDelay(elapsed, nextBaseDelay, activeProfile));
      };

      scheduleNext(profile.handTickMs);
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraState('denied');
        setCameraError(
          'Camera permission was denied. Allow camera access in browser settings to run live hand-to-food detection.',
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraState('unavailable');
        setCameraError('No camera device was detected on this machine.');
      } else {
        setCameraState('error');
        setCameraError('Could not start the camera stream. Try again or use Manual Scan.');
      }
    }
  }, [clearTimer, stop]);

  const setPowerMode = useCallback(
    (nextMode: PowerMode) => {
      if (nextMode === powerModeRef.current) return;
      powerModeRef.current = nextMode;
      savePowerMode(nextMode);
      setPowerModeState(nextMode);
      // Restart camera/delegate cleanly if currently active so lower resolution/fps & delegate apply immediately.
      if (activeRef.current) {
        void start();
      }
    },
    [start],
  );

  const togglePaused = useCallback(() => {
    if (!pausedRef.current) {
      pausedRef.current = true;
      machineRef.current.setPaused(true);
      setPaused(true);
      setMetrics((m) => ({ ...m, paused: true }));
      if (activeRef.current) {
        setSleepReason('Paused and camera stopped to save battery. Tap Resume to continue.');
        stop();
      }
    } else {
      pausedRef.current = false;
      machineRef.current.setPaused(false);
      setPaused(false);
      setMetrics((m) => ({ ...m, paused: false }));
      setSleepReason(null);
      void start();
    }
  }, [start, stop]);

  const resetState = useCallback(() => {
    machineRef.current.reset();
    lastOverlaySignatureRef.current = '';
    lastActivityMsRef.current = performance.now();
    focusFoodIdRef.current = null;
    focusStartMsRef.current = null;
    focusMissedAtMsRef.current = null;
    handHoldStartMsRef.current = null;
    handMissedAtMsRef.current = null;
    steadySceneStartMsRef.current = null;
    sceneMotionSeenRef.current = false;
    lastAlertAtMsRef.current = 0;
    lastAlertFoodIdRef.current = null;
    lastAlertGrayRef.current = null;
    lastCaptureProgressRef.current = INITIAL_CAPTURE_PROGRESS;
    setCaptureProgress(INITIAL_CAPTURE_PROGRESS);
    setMetrics({ ...INITIAL_METRICS, paused: machineRef.current.isPaused() });
  }, []);

  const triggerManualOverride = useCallback(() => {
    onUserGestureRef.current?.();
    const now = performance.now();
    lastActivityMsRef.current = now;
    lastAlertAtMsRef.current = now;
    lastAlertGrayRef.current = snapshotLatestGrayFrame();
    handHoldStartMsRef.current = null;
    steadySceneStartMsRef.current = null;
    sceneMotionSeenRef.current = false;
    const target = metrics.targetProduct ?? latestFoodsRef.current[0] ?? null;
    const overrideMetrics = machineRef.current.manualOverride(now, target);
    setMetrics(overrideMetrics);
    const doneProg: CaptureProgressState = {
      percent: 100,
      phase: 'captured',
      targetLabel: target?.displayLabel ?? null,
      hintKey: 'preparing_audio',
    };
    lastCaptureProgressRef.current = doneProg;
    setCaptureProgress(doneProg);
    const video = videoRef.current;
    if (!video) {
      onGraspTriggeredRef.current?.({
        targetProduct: target,
        croppedImageDataUrl: null,
        metrics: overrideMetrics,
      });
      return;
    }
    // Always pick the sharpest frame from a quick 3-frame burst at 1024px so wrapped packs/brands read cleanly.
    void captureSharpestFrameDataUrl(video, null, 1024, 0.88).then((frame) => {
      const finalFrame = frame ?? captureFrameOrCropDataUrl(video, null, 1024, 0.88);
      onGraspTriggeredRef.current?.({
        targetProduct: target,
        croppedImageDataUrl: finalFrame,
        metrics: overrideMetrics,
      });
    });
  }, [metrics.targetProduct]);

  // Immediately release camera hardware if user switches tabs, locks screen, or minimizes browser.
  useEffect(() => {
    const handleVisibilityChange = () => {
      if (document.hidden && activeRef.current) {
        setSleepReason(
          'Camera stopped while app was in background to save battery. Tap Start Auto Detection to resume.',
        );
        stop();
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);
    return () => {
      document.removeEventListener('visibilitychange', handleVisibilityChange);
    };
  }, [stop]);

  useEffect(() => {
    return () => {
      disposeModels();
    };
  }, [disposeModels]);

  return {
    videoRef,
    canvasRef,
    cameraState,
    cameraError,
    sleepReason,
    mlSleeping,
    powerMode,
    setPowerMode,
    handModelStatus,
    foodModelStatus,
    detectorModelName,
    paused,
    metrics,
    captureProgress,
    handCount,
    foodCount,
    lowLightWarning,
    luminance,
    start,
    stop,
    togglePaused,
    resetState,
    triggerManualOverride,
  };
}
