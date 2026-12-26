import { useState } from 'react';
import {
  Activity,
  AlertCircle,
  Camera,
  CameraOff,
  ChevronRight,
  Loader2,
  Pause,
  Play,
  RotateCcw,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { AudioPlaybackStatus } from '../hooks/useSpeechFeedback';
import { useAutoFoodInteraction } from '../hooks/useAutoFoodInteraction';
import { FoodEvaluationRecord } from '../types/health';
import {
  COCO_SSD_FOOD_CLASS_MAP,
  MISSING_CUSTOM_FOOD_CLASSES,
} from '../vision/foodObjectDetector';
import {
  DetectedFoodObject,
  INTERACTION_STATE_ORDER,
  InteractionDebugMetrics,
} from '../vision/interactionTypes';

interface DebugLabViewProps {
  muted: boolean;
  isSpeechSupported: boolean;
  isSpeaking: boolean;
  audioBlocked: boolean;
  audioStatus: AudioPlaybackStatus;
  autoEvaluating: boolean;
  autoError: string | null;
  latestResult: FoodEvaluationRecord | null;
  onUnlockAudio: () => void;
  onReplaySpeech: (text: string) => void;
  onTestAudio: () => void;
  onToggleMute: () => void;
  onOpenEvaluation: (record: FoodEvaluationRecord) => void;
  onAutoGraspTriggered: (payload: {
    targetProduct: DetectedFoodObject | null;
    croppedImageDataUrl: string | null;
    metrics: InteractionDebugMetrics;
  }) => void;
}

function modelStatusText(status: string): string {
  switch (status) {
    case 'ready':
      return 'Ready (on-device)';
    case 'loading':
      return 'Loading model...';
    case 'error':
      return 'Load failed';
    default:
      return 'Idle';
  }
}

function verdictClasses(verdict: FoodEvaluationRecord['verdict']): string {
  switch (verdict) {
    case 'suitable':
      return 'border-ok/30 bg-ok-soft text-ok';
    case 'caution':
      return 'border-caution/30 bg-caution-soft text-caution';
    case 'avoid':
      return 'border-danger/30 bg-danger-soft text-danger';
    default:
      return 'border-line bg-surface-subtle text-ink-muted';
  }
}

export function DebugLabView({
  muted,
  isSpeechSupported,
  isSpeaking,
  audioBlocked,
  audioStatus,
  autoEvaluating,
  autoError,
  latestResult,
  onUnlockAudio,
  onReplaySpeech,
  onTestAudio,
  onToggleMute,
  onOpenEvaluation,
  onAutoGraspTriggered,
}: DebugLabViewProps) {
  const [showSkeleton, setShowSkeleton] = useState(true);
  const [showBoxes, setShowBoxes] = useState(true);
  const [showDistanceLine, setShowDistanceLine] = useState(true);
  const [lastEventLog, setLastEventLog] = useState<string | null>(null);

  const tracker = useAutoFoodInteraction({
    showSkeleton,
    showBoxes,
    showDistanceLine,
    onUserGesture: onUnlockAudio,
    onGraspTriggered: (payload) => {
      const targetName = payload.targetProduct?.displayLabel ?? 'No food box detected';
      const timeStr =
        payload.metrics.timeToTriggerMs !== null
          ? `${payload.metrics.timeToTriggerMs} ms`
          : '0 ms';
      setLastEventLog(
        `Alert triggered for ${targetName} (${payload.metrics.triggerReason ?? 'Triggered'}) · Time to trigger: ${timeStr}`,
      );
      onAutoGraspTriggered(payload);
    },
  });

  const { metrics } = tracker;
  const currentStateIdx = INTERACTION_STATE_ORDER.indexOf(metrics.state);
  const nativeLabels = Array.from(
    new Set(Object.values(COCO_SSD_FOOD_CLASS_MAP).map((entry) => entry.displayLabel)),
  );

  return (
    <main className="mx-auto w-full max-w-7xl bg-white px-4 py-6 pb-24 sm:px-6 md:pb-12 lg:px-8">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-semibold text-[#6366F1]">
            Version 2 developer testing · MediaPipe Hand Landmarker + separate food detector
          </p>
          <h1 className="mt-0.5 text-[28px] font-bold tracking-tight text-ink">
            Interaction Debug Lab
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={tracker.togglePaused}
            aria-pressed={tracker.paused}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium transition-colors ${
              tracker.paused
                ? 'border-caution/40 bg-caution-soft text-caution'
                : 'border-line bg-surface text-ink hover:bg-surface-subtle'
            }`}
          >
            {tracker.paused ? (
              <Play className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Pause className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{tracker.paused ? 'Resume' : 'Pause'}</span>
          </button>

          <button
            type="button"
            onClick={onToggleMute}
            aria-pressed={muted}
            className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium transition-colors ${
              muted
                ? 'border-caution/40 bg-caution-soft text-caution'
                : 'border-line bg-surface text-ink hover:bg-surface-subtle'
            }`}
          >
            {muted ? (
              <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
            ) : (
              <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            )}
            <span>{muted ? 'Alerts muted' : 'Mute alerts'}</span>
          </button>

          <button
            type="button"
            onClick={onTestAudio}
            disabled={!isSpeechSupported}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50"
          >
            <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{isSpeaking ? 'Speaking...' : 'Test audio'}</span>
          </button>

          <button
            type="button"
            onClick={tracker.resetState}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset state</span>
          </button>
        </div>
      </div>

      {/* State Machine Progression Strip */}
      <section aria-label="Interaction state progression" className="mt-6 rounded-2xl border border-line bg-surface p-4 sm:p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2">
          <p className="text-xs font-semibold text-ink">Interaction state machine</p>
          <p className="font-mono text-xs tabular-nums text-ink-muted">
            Current: <span className="font-semibold text-ink">{metrics.state}</span> · Frames in
            state: {metrics.framesInCurrentState}
          </p>
        </div>

        <ol className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-7">
          {INTERACTION_STATE_ORDER.map((stepState, idx) => {
            const isCurrent = stepState === metrics.state;
            const isPassed = idx < currentStateIdx;
            const isAlert = stepState === 'ALERT_TRIGGERED' && isCurrent;
            return (
              <li
                key={stepState}
                className={`rounded-lg border px-2.5 py-2 font-mono text-[10px] leading-tight transition-colors ${
                  isAlert
                    ? 'border-danger bg-danger-soft font-semibold text-danger'
                    : isCurrent
                      ? 'border-accent bg-accent-soft font-semibold text-accent'
                      : isPassed
                        ? 'border-line bg-surface-subtle text-ink'
                        : 'border-line/70 bg-canvas text-ink-muted'
                }`}
              >
                {stepState.replace(/_/g, ' ')}
              </li>
            );
          })}
        </ol>
      </section>

      <div className="mt-6 grid items-start gap-6 lg:grid-cols-12 lg:gap-8">
        {/* Left: Live Camera + Skeleton & Bounding Box Overlay */}
        <section className="rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.03),0_4px_14px_rgba(17,24,39,0.03)] sm:p-6 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-base font-semibold text-ink">Live detection canvas</h2>
            <div className="flex items-center gap-3">
              <div
                role="group"
                aria-label="Power mode"
                className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-canvas p-0.5"
              >
                <button
                  type="button"
                  aria-pressed={tracker.powerMode === 'eco'}
                  onClick={() => tracker.setPowerMode('eco')}
                  className={`min-h-[26px] rounded-md px-2 text-[10px] font-semibold transition-colors ${
                    tracker.powerMode === 'eco' ? 'bg-ok text-white' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Eco
                </button>
                <button
                  type="button"
                  aria-pressed={tracker.powerMode === 'balanced'}
                  onClick={() => tracker.setPowerMode('balanced')}
                  className={`min-h-[26px] rounded-md px-2 text-[10px] font-semibold transition-colors ${
                    tracker.powerMode === 'balanced' ? 'bg-ink text-white' : 'text-ink-muted hover:text-ink'
                  }`}
                >
                  Balanced
                </button>
              </div>
              <span className="font-mono text-[11px] tabular-nums text-ink-muted">
                Hands: {tracker.handCount}/2 · Foods: {tracker.foodCount}
              </span>
            </div>
          </div>

          <div className="relative mt-4 aspect-[4/3] w-full overflow-hidden rounded-xl border border-line bg-ink">
            <video
              ref={tracker.videoRef}
              playsInline
              muted
              autoPlay
              className={`h-full w-full object-cover ${tracker.cameraState === 'active' ? 'block' : 'hidden'}`}
            />
            <canvas
              ref={tracker.canvasRef}
              data-testid="detection-overlay-canvas"
              className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
                tracker.cameraState === 'active' ? 'block' : 'hidden'
              }`}
            />

            {tracker.cameraState !== 'active' && (
              <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center text-white/90">
                {tracker.cameraState === 'denied' ||
                tracker.cameraState === 'unavailable' ||
                tracker.cameraState === 'error' ? (
                  <CameraOff className="h-8 w-8 text-white/70" aria-hidden="true" />
                ) : (
                  <Camera className="h-8 w-8 text-white/70" aria-hidden="true" />
                )}
                <p className="mt-3 text-sm font-medium">
                  {tracker.cameraState === 'requesting'
                    ? 'Requesting camera permission...'
                    : tracker.cameraState === 'denied'
                      ? 'Camera permission denied'
                      : tracker.cameraState === 'unavailable'
                        ? 'Camera unavailable'
                        : tracker.cameraState === 'error'
                          ? 'Camera stream error'
                          : 'Start live feed to test real hand and food tracking'}
                </p>
                <p className="mt-1 max-w-sm text-xs text-white/70">
                  {tracker.cameraError ??
                    tracker.sleepReason ??
                    'Eco mode skips AI while the scene is static and auto-stops the camera on pause, tab hide, or 2 min inactivity.'}
                </p>
              </div>
            )}

            {tracker.lowLightWarning && tracker.cameraState === 'active' && (
              <div className="absolute top-3 left-3 rounded-lg bg-caution px-3 py-1.5 text-xs font-medium text-white">
                Low lighting detected (luma {tracker.luminance})
              </div>
            )}
          </div>

          <div className="mt-4 flex flex-wrap gap-2">
            {tracker.cameraState === 'active' ? (
              <button
                type="button"
                onClick={tracker.stop}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-canvas px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle"
              >
                <CameraOff className="h-4 w-4" aria-hidden="true" />
                <span>Stop camera</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void tracker.start()}
                className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
              >
                <Camera className="h-4 w-4" aria-hidden="true" />
                <span>Start live detection</span>
              </button>
            )}

            <button
              type="button"
              onClick={tracker.triggerManualOverride}
              className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line bg-canvas px-4 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
            >
              <Zap className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Manual override</span>
            </button>
          </div>

          {/* Overlay toggles */}
          <div className="mt-4 flex flex-wrap items-center gap-4 border-t border-line pt-4 text-xs text-ink">
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={showSkeleton}
                onChange={(e) => setShowSkeleton(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              <span>21-landmark skeleton</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={showBoxes}
                onChange={(e) => setShowBoxes(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              <span>Food bounding boxes</span>
            </label>
            <label className="inline-flex cursor-pointer items-center gap-2">
              <input
                type="checkbox"
                checked={showDistanceLine}
                onChange={(e) => setShowDistanceLine(e.target.checked)}
                className="h-4 w-4 accent-accent"
              />
              <span>Distance vector</span>
            </label>
          </div>

          {(tracker.handModelStatus.error || tracker.foodModelStatus.error) && (
            <div
              role="alert"
              className="mt-4 flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft p-3.5 text-xs leading-relaxed text-danger"
            >
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
              <div className="space-y-1">
                {tracker.handModelStatus.error && <p>{tracker.handModelStatus.error}</p>}
                {tracker.foodModelStatus.error && <p>{tracker.foodModelStatus.error}</p>}
              </div>
            </div>
          )}

          {lastEventLog && (
            <p className="mt-4 border-t border-line pt-3 font-mono text-xs text-ink-muted">
              {lastEventLog}
            </p>
          )}

          {/* Evaluation Output Card — ensures grasp/override always produces visible output */}
          <div
            data-testid="debug-evaluation-output"
            className="mt-5 rounded-xl border border-line bg-canvas p-4 sm:p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-line pb-2.5">
              <h3 className="text-sm font-semibold text-ink">Evaluation output</h3>
              {latestResult && !autoEvaluating && (
                <span
                  className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${verdictClasses(latestResult.verdict)}`}
                >
                  {latestResult.verdictLabel}
                </span>
              )}
            </div>

            {autoEvaluating && (
              <div className="mt-4 flex items-center gap-2.5 text-xs text-ink-muted">
                <Loader2 className="h-4 w-4 shrink-0 animate-spin text-accent" aria-hidden="true" />
                <span>Identifying product with Gemini and evaluating against your profile...</span>
              </div>
            )}

            {!autoEvaluating && autoError && (
              <div
                role="alert"
                className="mt-3 flex items-start gap-2.5 rounded-lg border border-danger/25 bg-danger-soft p-3 text-xs leading-relaxed text-danger"
              >
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="space-y-1">
                  <p className="font-semibold">Could not confirm product</p>
                  <p>{autoError}</p>
                </div>
              </div>
            )}

            {!autoEvaluating && latestResult && (
              <div className="mt-3 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <p className="text-base font-bold tracking-tight text-ink">
                      {latestResult.product.productName}
                    </p>
                    <p className="mt-0.5 text-xs text-ink-muted">
                      <span className="font-mono tabular-nums">
                        {Math.round(latestResult.product.confidence * 100)}%
                      </span>{' '}
                      confidence ({latestResult.product.confidenceLabel}) · {latestResult.provenance.label}
                    </p>
                  </div>
                </div>

                <dl className="grid grid-cols-3 gap-2 rounded-lg border border-line bg-surface p-3 sm:grid-cols-6">
                  <MiniMacro label="Calories" value={latestResult.nutrition.caloriesKcal} unit="kcal" />
                  <MiniMacro label="Carbs" value={latestResult.nutrition.carbsG} unit="g" />
                  <MiniMacro label="Sugars" value={latestResult.nutrition.sugarsG} unit="g" />
                  <MiniMacro label="Fiber" value={latestResult.nutrition.fiberG} unit="g" />
                  <MiniMacro label="Protein" value={latestResult.nutrition.proteinG} unit="g" />
                  <MiniMacro label="Sodium" value={latestResult.nutrition.sodiumMg} unit="mg" />
                </dl>

                <p className="text-xs leading-relaxed text-ink">{latestResult.spokenMessage}</p>

                {audioBlocked && (
                  <p className="text-xs font-medium text-caution">
                    Your browser paused automatic audio playback. Tap Play audio feedback below to hear it.
                  </p>
                )}

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  {isSpeechSupported && (
                    <button
                      type="button"
                      onClick={() => onReplaySpeech(latestResult.spokenMessage)}
                      className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{audioBlocked ? 'Tap to play audio feedback' : 'Replay audio'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onOpenEvaluation(latestResult)}
                    className="inline-flex min-h-[38px] items-center gap-1 rounded-lg bg-accent px-3.5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
                  >
                    <span>View full evaluation</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              </div>
            )}

            {!autoEvaluating && !autoError && !latestResult && (
              <p className="mt-3 text-xs leading-relaxed text-ink-muted">
                Hold a fruit or product steadily for ~1.5s (with or without your hand visible behind
                it) to trigger instant voice feedback and Gemini identification automatically, or
                click <span className="font-semibold text-ink">Manual override</span> now.
              </p>
            )}
          </div>
        </section>

        {/* Right: Real Metrics & Honest Model Coverage */}
        <section className="space-y-6 lg:col-span-5">
          <div className="rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.03),0_4px_14px_rgba(17,24,39,0.03)] sm:p-6">
            <div className="flex items-center gap-2 border-b border-line pb-3">
              <Activity className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2 className="text-base font-semibold text-ink">Live telemetry</h2>
            </div>

            <dl className="mt-4 divide-y divide-line text-sm">
              <MetricRow
                label="Power profile"
                value={
                  tracker.mlSleeping
                    ? `${tracker.powerMode === 'eco' ? 'Eco' : 'Balanced'} (standby)`
                    : tracker.powerMode === 'eco'
                      ? 'Eco (CPU hands · ~3 fps)'
                      : 'Balanced (GPU hands · ~5 fps)'
                }
              />
              <MetricRow label="Hand Landmarker" value={modelStatusText(tracker.handModelStatus.status)} />
              <MetricRow
                label={`Food Detector (${tracker.detectorModelName})`}
                value={modelStatusText(tracker.foodModelStatus.status)}
              />
              <MetricRow
                label="Target food"
                value={
                  metrics.targetProduct
                    ? `${metrics.targetProduct.displayLabel} (raw: ${metrics.targetProduct.rawLabel})`
                    : 'None'
                }
              />
              <MetricRow
                label="Hand-to-food distance"
                value={
                  metrics.handToFoodDistance !== null ? metrics.handToFoodDistance.toFixed(3) : '—'
                }
                mono
              />
              <MetricRow
                label="Finger curl / posture"
                value={
                  metrics.fingerCurl !== null
                    ? `${metrics.fingerCurl.toFixed(2)} (${metrics.handPosture ?? 'unknown'})`
                    : '—'
                }
                mono
              />
              <MetricRow
                label="Box movement delta"
                value={metrics.boxMovement.toFixed(3)}
                mono
              />
              <MetricRow
                label="Detection confidence"
                value={
                  metrics.detectionConfidence !== null
                    ? `${Math.round(metrics.detectionConfidence * 100)}%`
                    : '—'
                }
                mono
              />
              <MetricRow
                label="Time to trigger alert"
                value={metrics.timeToTriggerMs !== null ? `${metrics.timeToTriggerMs} ms` : '—'}
                mono
              />
              <MetricRow
                label="Cooldown / grasp lock"
                value={
                  metrics.cooldownRemainingMs > 0
                    ? `${(metrics.cooldownRemainingMs / 1000).toFixed(1)}s · ${metrics.graspLocked ? 'Locked' : 'Unlocked'}`
                    : metrics.graspLocked
                      ? 'Locked (holding)'
                      : 'Ready'
                }
                mono
              />
              <MetricRow
                label="Ambient brightness (0–255)"
                value={tracker.luminance !== null ? String(tracker.luminance) : '—'}
                mono
              />
              <MetricRow
                label="Audio output"
                value={
                  audioStatus === 'loading'
                    ? 'Synthesizing...'
                    : audioStatus === 'playing'
                      ? 'Playing'
                      : audioStatus === 'played'
                        ? 'Played'
                        : audioStatus === 'blocked'
                          ? 'Blocked (tap replay)'
                          : audioStatus === 'muted'
                            ? 'Muted'
                            : audioStatus === 'error'
                              ? 'Error'
                              : 'Ready'
                }
              />
            </dl>
          </div>

          <div className="rounded-2xl border border-line bg-white p-5 shadow-[0_1px_2px_rgba(17,24,39,0.03),0_4px_14px_rgba(17,24,39,0.03)] sm:p-6">
            <h2 className="border-b border-line pb-3 text-base font-semibold text-ink">
              Object detector coverage
            </h2>
            <p className="mt-3 text-xs font-semibold text-ink">Natively detected (COCO-SSD):</p>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              {nativeLabels.join(' · ')}
            </p>
            <p className="mt-4 text-xs font-semibold text-caution">
              Requires custom model or Gemini SKU lookup:
            </p>
            <ul className="mt-1.5 list-disc space-y-1 pl-4 text-xs leading-relaxed text-ink-muted">
              {MISSING_CUSTOM_FOOD_CLASSES.map((item) => (
                <li key={item}>{item}</li>
              ))}
            </ul>
            <p className="mt-3 border-t border-line pt-3 text-[11px] leading-relaxed text-ink-muted">
              Plug a custom packaged-food detector into{' '}
              <span className="font-mono text-ink">registerCustomFoodDetector()</span> in{' '}
              <span className="font-mono text-ink">src/vision/foodObjectDetector.ts</span> without
              changing the state machine or UI.
            </p>
          </div>
        </section>
      </div>
    </main>
  );
}

function MetricRow({
  label,
  value,
  mono = false,
}: {
  label: string;
  value: string;
  mono?: boolean;
}) {
  return (
    <div className="flex items-baseline justify-between gap-4 py-2.5">
      <dt className="text-xs text-ink-muted">{label}</dt>
      <dd
        className={`text-right text-xs font-medium text-ink ${mono ? 'font-mono tabular-nums' : ''}`}
      >
        {value}
      </dd>
    </div>
  );
}

function MiniMacro({
  label,
  value,
  unit,
}: {
  label: string;
  value: number | null;
  unit: string;
}) {
  return (
    <div className="min-w-0">
      <dt className="text-[10px] font-medium text-ink-muted">{label}</dt>
      <dd className="mt-0.5 font-mono text-xs font-semibold tabular-nums text-ink">
        {value === null ? '—' : `${value} ${unit}`}
      </dd>
    </div>
  );
}
