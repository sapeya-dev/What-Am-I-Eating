import { Camera, Check, Volume2 } from 'lucide-react';
import { AppLanguage } from '../types/health';
import { CaptureProgressState } from '../vision/captureProgress';

interface CaptureProgressRingProps {
  progress: CaptureProgressState;
  language: AppLanguage;
  onTapScan?: () => void;
  disableTapScan?: boolean;
}

const RADIUS = 42;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

function getHintText(hintKey: CaptureProgressState['hintKey'], language: AppLanguage): string {
  if (language === 'ta') {
    switch (hintKey) {
      case 'show_food':
        return 'உணவு அல்லது பாக்கெட்டை கையில் காட்டவும்';
      case 'hold_closer':
        return 'பொருளை சற்று அருகில் காட்டவும்';
      case 'hold_steady':
        return 'அப்படியே பிடிக்கவும் — 100% ஆனதும் குரல் வரும்';
      case 'almost_done':
        return 'கிட்டத்தட்ட முடிந்தது — அப்படியே பிடிக்கவும்';
      case 'preparing_audio':
        return 'பிடிக்கப்பட்டது! குரல் தயாராகிறது...';
      case 'playing_audio':
        return 'குரல் தகவல் ஒலிக்கிறது...';
      case 'swap_item':
        return 'முடிந்தது! அடுத்த பொருளைக் காட்டவும்';
      case 'retry_clearer':
        return 'உணவு தெரியவில்லை — மீண்டும் காட்டவும்';
    }
  }

  switch (hintKey) {
    case 'show_food':
      return 'Hold any food or wrapper — or tap Scan now';
    case 'hold_closer':
      return 'Move the item slightly closer';
    case 'hold_steady':
      return 'Hold steady — reaches 100% for audio';
    case 'almost_done':
      return 'Almost captured — keep holding';
    case 'preparing_audio':
      return 'Captured — preparing audio...';
    case 'playing_audio':
      return 'Playing spoken feedback...';
    case 'swap_item':
      return 'Done! Swap to another item anytime';
    case 'retry_clearer':
      return 'No food seen clearly — try again';
  }
}

function getRingHeadline(progress: CaptureProgressState, language: AppLanguage): string {
  const label = progress.targetLabel?.trim();
  if (progress.phase === 'analyzing' || progress.phase === 'captured') {
    return language === 'ta' ? 'பிடிக்கப்பட்டது' : 'Captured';
  }
  if (progress.phase === 'speaking') {
    return language === 'ta' ? 'ஒலி ஒலிக்கிறது' : 'Speaking';
  }
  if (progress.phase === 'ready_next') {
    return language === 'ta' ? 'முடிந்தது' : 'Ready for next';
  }
  if (progress.phase === 'retry') {
    return language === 'ta' ? 'தெளிவாகக் காட்டவும்' : 'Retry scan';
  }
  if (progress.percent > 0 && label) {
    return label;
  }
  if (progress.percent > 0) {
    return language === 'ta' ? 'ஸ்கேன் ஆகிறது...' : 'Scanning item...';
  }
  return language === 'ta' ? 'தயார்' : 'Ready';
}

/**
 * Unobstructed full-frame camera HUD:
 * Keeps the entire center viewfinder completely open (never covers chocolate bars, wrappers,
 * or nutrition labels with a dark circle) and docks the fingerprint-style 0–100% progress
 * ring cleanly along the bottom edge with a 1-tap Scan button.
 */
export function CaptureProgressRing({
  progress,
  language,
  onTapScan,
  disableTapScan = false,
}: CaptureProgressRingProps) {
  const clamped = Math.max(0, Math.min(100, progress.percent));
  const strokeDashoffset = CIRCUMFERENCE * (1 - clamped / 100);

  const isDone =
    progress.phase === 'captured' ||
    progress.phase === 'analyzing' ||
    progress.phase === 'speaking' ||
    progress.phase === 'ready_next';
  const isRetry = progress.phase === 'retry';
  const arcColor = isRetry ? '#b45309' : isDone ? '#10b981' : '#14b8a6';

  return (
    <div
      aria-live="polite"
      className="pointer-events-none absolute inset-0 flex flex-col justify-between p-2.5 sm:p-3"
    >
      {/* Subtle wide corner guides (no center obstruction — full camera frame works) */}
      <div className="pointer-events-none absolute inset-3 sm:inset-4" aria-hidden="true">
        <span className="absolute top-0 left-0 h-5 w-5 rounded-tl-md border-t-2 border-l-2 border-white/55" />
        <span className="absolute top-0 right-0 h-5 w-5 rounded-tr-md border-t-2 border-r-2 border-white/55" />
        <span className="absolute bottom-14 left-0 h-5 w-5 rounded-bl-md border-b-2 border-l-2 border-white/45 sm:bottom-16" />
        <span className="absolute right-0 bottom-14 h-5 w-5 rounded-br-md border-r-2 border-b-2 border-white/45 sm:bottom-16" />
      </div>

      {/* Top minimal live readout */}
      <div className="flex w-full items-center justify-center">
        <div
          className={`inline-flex items-center gap-1.5 rounded-lg px-2.5 py-1 text-[11px] font-semibold text-white transition-colors duration-200 ${
            isRetry ? 'bg-[#9a5b13]/95' : isDone ? 'bg-[#1b6b46]/95' : 'bg-[#13201c]/90'
          }`}
        >
          <span className="font-mono tabular-nums">{clamped}%</span>
          <span aria-hidden="true" className="opacity-50">·</span>
          <span className="max-w-[220px] truncate">{getRingHeadline(progress, language)}</span>
        </div>
      </div>

      {/* Bottom docked progress bar + compact fingerprint ring + 1-tap Scan now */}
      <div className="pointer-events-auto flex w-full items-center gap-3 rounded-xl bg-[#13201c]/92 px-3 py-2 text-white">
        {/* Compact fingerprint-style ring */}
        <div className="relative flex h-11 w-11 shrink-0 items-center justify-center">
          <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
            <circle
              cx="50"
              cy="50"
              r={RADIUS}
              fill="none"
              stroke="rgba(255, 255, 255, 0.25)"
              strokeWidth="7"
            />
            <g className="origin-center -rotate-90">
              <circle
                cx="50"
                cy="50"
                r="27"
                fill="none"
                stroke={clamped >= 35 ? arcColor : 'rgba(255, 255, 255, 0.22)'}
                strokeWidth="3"
                strokeDasharray="16 10"
                strokeLinecap="round"
                className="transition-colors duration-200"
              />
              <circle
                cx="50"
                cy="50"
                r={RADIUS}
                fill="none"
                stroke={arcColor}
                strokeWidth="8"
                strokeLinecap="round"
                strokeDasharray={CIRCUMFERENCE}
                strokeDashoffset={strokeDashoffset}
                style={{ transition: 'stroke-dashoffset 140ms ease-out, stroke 200ms ease' }}
              />
            </g>
          </svg>
          <span className="absolute flex items-center justify-center">
            {progress.phase === 'speaking' ? (
              <Volume2 className="h-4 w-4 text-emerald-300" aria-hidden="true" />
            ) : isDone ? (
              <Check className="h-4 w-4 text-emerald-300" strokeWidth={3} aria-hidden="true" />
            ) : (
              <span className="font-mono text-[10px] font-bold tabular-nums">{clamped}%</span>
            )}
          </span>
        </div>

        {/* Status copy + progress track */}
        <div className="min-w-0 flex-1">
          <p className="truncate text-[11px] font-medium leading-tight">
            {getHintText(progress.hintKey, language)}
          </p>
          <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-white/20">
            <div
              className={`h-full rounded-full transition-all duration-150 ease-out ${
                isRetry ? 'bg-caution' : isDone ? 'bg-emerald-400' : 'bg-teal-400'
              }`}
              style={{ width: `${clamped}%` }}
            />
          </div>
        </div>

        {/* 1-tap instant capture for glossy chocolate wrappers or tricky angles */}
        {onTapScan && (
          <button
            type="button"
            disabled={disableTapScan}
            onClick={onTapScan}
            aria-label={language === 'ta' ? 'இப்போது ஸ்கேன் செய்' : 'Scan current frame now'}
            className="inline-flex min-h-[34px] shrink-0 items-center gap-1.5 rounded-lg bg-teal-600 px-3 text-[11px] font-semibold text-white transition-colors hover:bg-teal-500 disabled:opacity-50"
          >
            <Camera className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{language === 'ta' ? 'ஸ்கேன்' : 'Scan now'}</span>
          </button>
        )}
      </div>
    </div>
  );
}

/**
 * Compact static ring graphic shown before the camera starts so users immediately
 * understand the 0% → 100% hold-to-hear concept without obstructing the camera.
 */
export function CaptureRingIdlePreview({ language }: { language: AppLanguage }) {
  return (
    <div className="flex flex-col items-center gap-2">
      <div className="relative flex h-14 w-14 items-center justify-center">
        <svg viewBox="0 0 100 100" className="h-full w-full" aria-hidden="true">
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            stroke="rgba(255,255,255,0.22)"
            strokeWidth="6"
          />
          <circle
            cx="50"
            cy="50"
            r={RADIUS}
            fill="none"
            stroke="#14b8a6"
            strokeWidth="6.5"
            strokeLinecap="round"
            strokeDasharray={CIRCUMFERENCE}
            strokeDashoffset={CIRCUMFERENCE * 0.65}
            transform="rotate(-90 50 50)"
          />
        </svg>
        <span className="absolute font-mono text-[11px] font-bold text-white tabular-nums">35%</span>
      </div>
      <span className="text-[11px] font-medium text-teal-200/90">
        {language === 'ta'
          ? 'கேமராவில் எங்கும் காட்டுங்கள் — 100% ஆனதும் குரல் வரும்'
          : 'Show any item anywhere in camera — reaches 100% for audio'}
      </span>
    </div>
  );
}
