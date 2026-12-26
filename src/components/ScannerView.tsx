import { ChangeEvent, FormEvent, useCallback, useEffect, useRef, useState } from 'react';
import {
  AlertCircle,
  Camera,
  CameraOff,
  Loader2,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Search,
  Upload,
  Volume2,
  VolumeX,
  Zap,
} from 'lucide-react';
import { useAutoFoodInteraction } from '../hooks/useAutoFoodInteraction';
import {
  analyzeFoodImage,
  browseIndianFoods,
  fetchCatalogStats,
  lookupNutritionDatabase,
} from '../lib/api';
import {
  buildAutoGraspSpokenMessage,
  evaluateFoodAgainstProfile,
  getConfidenceLabel,
} from '../lib/nutritionEvaluator';
import {
  AppLanguage,
  FoodEvaluationRecord,
  HealthProfile,
  LookupResultItem,
  VoiceTone,
} from '../types/health';
import { DetectedFoodObject, InteractionDebugMetrics } from '../vision/interactionTypes';

import { AudioPlaybackStatus } from '../hooks/useSpeechFeedback';
import { CaptureProgressRing, CaptureRingIdlePreview } from './CaptureProgressRing';

interface ScannerViewProps {
  profile: HealthProfile;
  language: AppLanguage;
  voiceTone: VoiceTone;
  onChangeLanguage: (language: AppLanguage) => void;
  onChangeVoiceTone: (tone: VoiceTone) => void;
  muted: boolean;
  audioStatus: AudioPlaybackStatus;
  audioError?: string | null;
  onToggleMute: () => void;
  onUnlockAudio: () => void;
  onTestAudio: () => void;
  onPlayChime: () => void;
  onSpeakInstant: (text: string) => void;
  onSpeakAlert: (text: string) => void;
  onReplayAudio: (text: string) => void;
  onOpenDebugLab: () => void;
  onAddToCompare?: (item: LookupResultItem) => void;
  onAutoRecordReady: (record: FoodEvaluationRecord) => void;
  onOpenEvaluation: (record: FoodEvaluationRecord) => void;
  onEvaluationReady: (record: FoodEvaluationRecord) => void;
}

type CameraStatus = 'idle' | 'requesting' | 'active' | 'denied' | 'unavailable' | 'error';
type ScannerMode = 'manual' | 'auto';

interface IndianFilterChip {
  id: string;
  label: string;
  region?: string;
  category?: string;
}

const INDIAN_FILTER_CHIPS: IndianFilterChip[] = [
  { id: 'all', label: 'All' },
  { id: 'meals', label: 'Meals', category: 'meal_tiffin' },
  { id: 'snacks', label: 'Snacks', category: 'snack' },
  { id: 'fruits', label: 'Fruits', category: 'fruit' },
  { id: 'vegetables', label: 'Veggies', category: 'vegetable' },
  { id: 'groceries', label: 'Groceries', category: 'grocery' },
  { id: 'sweets', label: 'Sweets', category: 'sweet' },
  { id: 'drinks', label: 'Drinks', category: 'dairy_drink' },
  { id: 'packaged', label: 'Packaged', category: 'packaged' },
  { id: 'south', label: 'South', region: 'South India' },
  { id: 'north', label: 'North', region: 'North India' },
  { id: 'west', label: 'West', region: 'West India' },
  { id: 'east', label: 'East', region: 'East India' },
];

const QUICK_LOOKUP_TERMS = [
  'amul dark chocolate',
  'idli',
  'chicken biryani',
  'dhokla',
  'mango',
  'broccoli',
  'maggi',
  'rolled oats',
];

function formatNutrientPreview(value: number | null, unit: string): string {
  return value === null ? '—' : `${value} ${unit}`;
}

export function ScannerView({
  profile,
  language,
  voiceTone,
  onChangeLanguage,
  onChangeVoiceTone,
  muted,
  audioStatus,
  audioError,
  onToggleMute,
  onUnlockAudio,
  onTestAudio,
  onPlayChime,
  onSpeakInstant,
  onSpeakAlert,
  onReplayAudio,
  onOpenDebugLab,
  onAddToCompare,
  onAutoRecordReady,
  onOpenEvaluation,
  onEvaluationReady,
}: ScannerViewProps) {
  const [mode, setMode] = useState<ScannerMode>('auto');

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const triggerInFlightRef = useRef(false);
  const lastCueSpokenAtRef = useRef(0);
  const lastFailureAtRef = useRef(0);
  const lastFailureSpokenAtRef = useRef(0);
  const lastSuccessAtRef = useRef(0);
  const errorResetTimerRef = useRef<number | null>(null);
  const successCooldownTimerRef = useRef<number | null>(null);
  const triggerWatchdogRef = useRef<number | null>(null);
  const resetAutoStateRef = useRef<() => void>(() => undefined);

  const [cameraStatus, setCameraStatus] = useState<CameraStatus>('idle');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [analyzing, setAnalyzing] = useState(false);
  const [postSuccessCooling, setPostSuccessCooling] = useState(false);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [capturedPreview, setCapturedPreview] = useState<string | null>(null);
  const [latestLiveResult, setLatestLiveResult] = useState<FoodEvaluationRecord | null>(null);
  const [lastIdentifiedBanner, setLastIdentifiedBanner] = useState<{
    name: string;
    confidencePct: number;
    confidenceLabel: string;
  } | null>(null);

  // Indian Food Reference + Open Food Facts lookup state
  const [searchQuery, setSearchQuery] = useState('');
  const [activeFilterId, setActiveFilterId] = useState<string>('all');
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [searchResults, setSearchResults] = useState<LookupResultItem[] | null>(null);
  const [searchSourceLabel, setSearchSourceLabel] = useState<string | null>(null);
  const [catalogTotalCount, setCatalogTotalCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    void fetchCatalogStats()
      .then((stats) => {
        if (active && Number.isFinite(stats.totalFoods) && stats.totalFoods > 0) {
          setCatalogTotalCount(stats.totalFoods);
        }
      })
      .catch(() => {
        // Non-blocking decorative count fetch.
      });
    return () => {
      active = false;
    };
  }, []);

  const stopManualCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  const handleAutoTrigger = useCallback(
    async ({
      targetProduct,
      croppedImageDataUrl,
      metrics,
    }: {
      targetProduct: DetectedFoodObject | null;
      croppedImageDataUrl: string | null;
      metrics: InteractionDebugMetrics;
    }) => {
      if (!croppedImageDataUrl) {
        const noFrameMsg =
          language === 'ta'
            ? 'நேரடி கேமரா படம் கிடைக்கவில்லை. கேமராவைத் தொடங்கி உணவுப் பொருளைக் காட்டவும்.'
            : 'No live frame available to evaluate. Start the camera or upload a photo.';
        setAnalysisError(noFrameMsg);
        onSpeakAlert(noFrameMsg);
        return;
      }

      const now = performance.now();
      const isManual =
        typeof metrics.triggerReason === 'string' &&
        /manual override/i.test(metrics.triggerReason);

      if (triggerInFlightRef.current) return;
      // After a valid result, pause automatic scans briefly so lowering the item never triggers
      // a false scan or cuts off the spoken answer. Manual taps always run immediately.
      if (!isManual && lastSuccessAtRef.current > 0 && now - lastSuccessAtRef.current < 2_800) {
        return;
      }
      // After an unclear frame, pause automatic retries briefly so the app never loops rapidly.
      if (!isManual && lastFailureAtRef.current > 0 && now - lastFailureAtRef.current < 2_500) {
        return;
      }
      triggerInFlightRef.current = true;
      if (triggerWatchdogRef.current !== null) {
        window.clearTimeout(triggerWatchdogRef.current);
      }
      // Hard watchdog guarantees triggerInFlightRef can never wedge the scanner until page refresh.
      triggerWatchdogRef.current = window.setTimeout(() => {
        triggerInFlightRef.current = false;
        setAnalyzing(false);
        triggerWatchdogRef.current = null;
      }, 20_000);
      if (errorResetTimerRef.current !== null) {
        window.clearTimeout(errorResetTimerRef.current);
        errorResetTimerRef.current = null;
      }

      // Play a crisp chime immediately; only speak "Checking..." on manual taps so live cues
      // never compete with or cancel the actual nutrition voice response.
      const instantCue =
        language === 'ta'
          ? targetProduct?.category === 'fruit'
            ? 'ஒரு நிமிடம், இந்த பழத்தை சரிபார்க்கிறேன்.'
            : targetProduct?.category === 'soft_drink_bottle' ||
                targetProduct?.category === 'beverage_container'
              ? 'ஒரு நிமிடம், இந்த பானத்தை சரிபார்க்கிறேன்.'
              : 'ஒரு நிமிடம், இதை சரிபார்க்கிறேன்.'
          : targetProduct?.category === 'fruit'
            ? 'Checking that fruit.'
            : targetProduct?.category === 'soft_drink_bottle' ||
                targetProduct?.category === 'beverage_container'
              ? 'Checking that drink.'
              : 'Checking that item.';
      onPlayChime();
      if (isManual) {
        lastCueSpokenAtRef.current = now;
        onSpeakInstant(instantCue);
      }
      setAnalyzing(true);
      setAnalysisError(null);
      setCapturedPreview(croppedImageDataUrl);

      try {
        // Send the single generously padded / full frame to fast Gemini Vision.
        const result = await analyzeFoodImage({
          imageBase64: croppedImageDataUrl,
          mimeType: 'image/jpeg',
          profile,
          fastMode: true,
          language,
        });

        const baseEvaluation = evaluateFoodAgainstProfile({
          id: `auto-${Date.now()}`,
          createdAt: new Date().toISOString(),
          inputMode: 'auto_grasp',
          imagePreviewDataUrl:
            croppedImageDataUrl.length < 350_000 ? croppedImageDataUrl : null,
          product: result.product,
          nutrition: result.nutrition,
          provenance: result.provenance,
          profile,
          aiNote: result.aiNote,
          language,
          voiceTone,
          needsIngredientsPhoto: result.needsIngredientsPhoto,
          webSources: result.webSources,
        });

        const spokenMessage = buildAutoGraspSpokenMessage(
          baseEvaluation,
          language,
          voiceTone,
          profile.name,
        );
        const enriched: FoodEvaluationRecord = { ...baseEvaluation, spokenMessage };
        lastFailureAtRef.current = 0;
        lastSuccessAtRef.current = performance.now();
        setPostSuccessCooling(true);
        if (successCooldownTimerRef.current !== null) {
          window.clearTimeout(successCooldownTimerRef.current);
        }
        successCooldownTimerRef.current = window.setTimeout(() => {
          setPostSuccessCooling(false);
          successCooldownTimerRef.current = null;
        }, 2_800);
        setAnalysisError(null);
        setLatestLiveResult(enriched);
        setLastIdentifiedBanner({
          name: enriched.product.productName,
          confidencePct: Math.round(enriched.product.confidence * 100),
          confidenceLabel: enriched.product.confidenceLabel,
        });
        // Keep the live camera running and play spoken feedback immediately instead of navigating away.
        onAutoRecordReady(enriched);
      } catch (err) {
        const failNow = performance.now();
        lastFailureAtRef.current = failNow;
        const msg =
          err instanceof Error
            ? err.message
            : 'No food detected clearly. Hold the item steadily or tap Scan now.';
        setAnalysisError(msg);
        // Always speak concise feedback on explicit manual taps; suppress background auto-422 alerts
        // so they never interrupt valid spoken guidance.
        if (isManual && failNow - lastFailureSpokenAtRef.current >= 2_500) {
          lastFailureSpokenAtRef.current = failNow;
          onSpeakAlert(
            language === 'ta'
              ? 'தெளிவாகத் தெரியவில்லை. உணவுப் பொருளை சற்று அருகே காட்டி, மீண்டும் ஸ்கேன் செய்யவும்.'
              : 'Could not detect a food item clearly. Hold it closer and tap Scan now.',
          );
        }
        // Auto-clear the retry flash and reset the progress ring back to 0% Ready so it never sticks at 100%.
        if (errorResetTimerRef.current !== null) {
          window.clearTimeout(errorResetTimerRef.current);
        }
        errorResetTimerRef.current = window.setTimeout(() => {
          setAnalysisError(null);
          resetAutoStateRef.current();
          errorResetTimerRef.current = null;
        }, 2_500);
      } finally {
        if (triggerWatchdogRef.current !== null) {
          window.clearTimeout(triggerWatchdogRef.current);
          triggerWatchdogRef.current = null;
        }
        triggerInFlightRef.current = false;
        setAnalyzing(false);
      }
    },
    [language, voiceTone, profile, onAutoRecordReady, onPlayChime, onSpeakAlert, onSpeakInstant],
  );

  const autoTracker = useAutoFoodInteraction({
    onGraspTriggered: (payload) => {
      void handleAutoTrigger(payload);
    },
    onUserGesture: onUnlockAudio,
    showSkeleton: true,
    showBoxes: true,
    showDistanceLine: true,
    suppressAutoTrigger:
      analyzing ||
      postSuccessCooling ||
      audioStatus === 'loading' ||
      audioStatus === 'playing',
  });

  useEffect(() => {
    resetAutoStateRef.current = autoTracker.resetState;
  }, [autoTracker.resetState]);

  // Switching language (EN <-> தமிழ்) or voice tone (Pro <-> Funny) must immediately unlock
  // the scanner so the user can re-scan the exact same food right away without refreshing.
  useEffect(() => {
    lastSuccessAtRef.current = 0;
    lastFailureAtRef.current = 0;
    lastFailureSpokenAtRef.current = 0;
    setPostSuccessCooling(false);
    setAnalysisError(null);
    if (successCooldownTimerRef.current !== null) {
      window.clearTimeout(successCooldownTimerRef.current);
      successCooldownTimerRef.current = null;
    }
    if (errorResetTimerRef.current !== null) {
      window.clearTimeout(errorResetTimerRef.current);
      errorResetTimerRef.current = null;
    }
    resetAutoStateRef.current();
  }, [language, voiceTone]);

  useEffect(() => {
    return () => {
      if (errorResetTimerRef.current !== null) window.clearTimeout(errorResetTimerRef.current);
      if (successCooldownTimerRef.current !== null) window.clearTimeout(successCooldownTimerRef.current);
      if (triggerWatchdogRef.current !== null) window.clearTimeout(triggerWatchdogRef.current);
      stopManualCamera();
    };
  }, [stopManualCamera]);

  const switchMode = (next: ScannerMode) => {
    if (next === mode) return;
    setAnalysisError(null);
    if (next === 'manual') {
      autoTracker.stop();
    } else {
      stopManualCamera();
      setCameraStatus('idle');
    }
    setMode(next);
  };

  const startManualCamera = useCallback(async () => {
    onUnlockAudio();
    setCameraError(null);
    setAnalysisError(null);

    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      setCameraStatus('unavailable');
      setCameraError(
        'Live camera preview is not supported in this browser. Upload a photo or search the nutrition database instead.',
      );
      return;
    }

    setCameraStatus('requesting');
    try {
      stopManualCamera();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: { ideal: 'environment' },
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
        audio: false,
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play().catch(() => undefined);
      }
      setCameraStatus('active');
    } catch (err) {
      const name = err instanceof Error ? err.name : '';
      if (name === 'NotAllowedError' || name === 'PermissionDeniedError') {
        setCameraStatus('denied');
        setCameraError(
          'Camera permission was denied. Allow camera access in browser settings, or upload a photo / search by barcode.',
        );
      } else if (name === 'NotFoundError' || name === 'DevicesNotFoundError') {
        setCameraStatus('unavailable');
        setCameraError(
          'No camera device was detected. You can upload a food photo or search the Open Food Facts database below.',
        );
      } else {
        setCameraStatus('error');
        setCameraError('Could not start the camera preview. Try again, upload a photo, or search by product name.');
      }
    }
  }, [onUnlockAudio, stopManualCamera]);

  const runGeminiAnalysis = useCallback(
    async (dataUrl: string, mimeType: string, inputMode: 'camera' | 'upload') => {
      setAnalyzing(true);
      setAnalysisError(null);
      setCapturedPreview(dataUrl);
      setLastIdentifiedBanner(null);

      try {
        const result = await analyzeFoodImage({
          imageBase64: dataUrl,
          mimeType,
          profile,
          language,
        });

        setLastIdentifiedBanner({
          name: result.product.productName,
          confidencePct: Math.round(result.product.confidence * 100),
          confidenceLabel: result.product.confidenceLabel,
        });

        const evaluation = evaluateFoodAgainstProfile({
          id: `scan-${Date.now()}`,
          createdAt: new Date().toISOString(),
          inputMode,
          imagePreviewDataUrl: dataUrl.length < 350_000 ? dataUrl : null,
          product: result.product,
          nutrition: result.nutrition,
          provenance: result.provenance,
          profile,
          aiNote: result.aiNote,
          language,
          voiceTone,
          needsIngredientsPhoto: result.needsIngredientsPhoto,
          webSources: result.webSources,
        });

        onEvaluationReady(evaluation);
      } catch (err) {
        setAnalysisError(err instanceof Error ? err.message : 'Food analysis failed. Try again.');
      } finally {
        setAnalyzing(false);
      }
    },
    [language, voiceTone, profile, onEvaluationReady],
  );

  const handleCaptureFrame = async () => {
    const video = videoRef.current;
    if (!video || cameraStatus !== 'active' || video.videoWidth === 0) {
      setAnalysisError('Camera preview is not ready yet. Wait a moment or upload a photo.');
      return;
    }

    const canvas = document.createElement('canvas');
    const maxDim = 1024;
    const scale = Math.min(1, maxDim / Math.max(video.videoWidth, video.videoHeight));
    canvas.width = Math.round(video.videoWidth * scale);
    canvas.height = Math.round(video.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      setAnalysisError('Unable to capture frame from the camera.');
      return;
    }
    ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.82);
    stopManualCamera();
    setCameraStatus('idle');
    await runGeminiAnalysis(dataUrl, 'image/jpeg', 'camera');
  };

  const handleFileChange = (event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    event.target.value = '';
    if (!file) return;

    const allowed = ['image/jpeg', 'image/png', 'image/webp'];
    if (!allowed.includes(file.type)) {
      setAnalysisError('Please choose a JPEG, PNG, or WebP image.');
      return;
    }
    if (file.size > 5 * 1024 * 1024) {
      setAnalysisError('Image exceeds the 5 MB limit. Choose a smaller photo.');
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const dataUrl = typeof reader.result === 'string' ? reader.result : '';
      if (dataUrl) {
        stopManualCamera();
        autoTracker.stop();
        setCameraStatus('idle');
        void runGeminiAnalysis(dataUrl, file.type, 'upload');
      }
    };
    reader.onerror = () => {
      setAnalysisError('Could not read the selected image file.');
    };
    reader.readAsDataURL(file);
  };

  const activeFilter = INDIAN_FILTER_CHIPS.find((c) => c.id === activeFilterId) ?? INDIAN_FILTER_CHIPS[0];

  const runDatabaseSearch = async (query: string, filter: IndianFilterChip = activeFilter) => {
    setSearching(true);
    setSearchError(null);
    setSearchResults(null);
    setSearchSourceLabel(null);

    try {
      if (filter.id !== 'all' && !/^\d{6,18}$/.test(query.replace(/\s+/g, ''))) {
        const res = await browseIndianFoods({
          query: query || undefined,
          region: filter.region,
          category: filter.category,
          limit: 60,
        });
        setSearchResults(res.results);
        setSearchSourceLabel(res.source);
      } else {
        const res = await lookupNutritionDatabase(query);
        setSearchResults(res.results);
        setSearchSourceLabel(res.source);
      }
    } catch (err) {
      setSearchError(err instanceof Error ? err.message : 'Unable to reach nutrition database.');
    } finally {
      setSearching(false);
    }
  };

  const handleLookupSubmit = async (event: FormEvent) => {
    event.preventDefault();
    const trimmed = searchQuery.trim();
    if (!trimmed && activeFilter.id === 'all') {
      setSearchError('Enter a food name, Tamil name, or barcode — or pick a region/category chip.');
      return;
    }
    await runDatabaseSearch(trimmed, activeFilter);
  };

  const handleSelectFilterChip = (chip: IndianFilterChip) => {
    setActiveFilterId(chip.id);
    setSearchError(null);
    const trimmed = searchQuery.trim();
    if (chip.id === 'all' && !trimmed) {
      setSearchResults(null);
      setSearchSourceLabel(null);
      return;
    }
    void runDatabaseSearch(trimmed, chip);
  };

  const handleSelectLookupItem = (item: LookupResultItem) => {
    const confidence = 1.0;
    const evaluation = evaluateFoodAgainstProfile({
      id: `lookup-${Date.now()}`,
      createdAt: new Date().toISOString(),
      inputMode: 'lookup',
      imagePreviewDataUrl: null,
      product: {
        productName: item.productName,
        brand: item.brand,
        category: item.category,
        barcode: item.barcode || null,
        confidence,
        confidenceLabel: getConfidenceLabel(confidence),
        ingredientsText: item.ingredientsText,
        detectedAllergens: item.allergens,
        nutritionLabelVisible: false,
      },
      nutrition: item.nutrition,
      provenance: item.hasCompleteMacros
        ? {
            source: 'verified_database',
            label: 'Verified database',
            databaseName: item.sourceName || 'Open Food Facts',
            barcode: item.barcode || null,
            sourceUrl: item.sourceUrl,
            note: `Retrieved directly from ${item.sourceName || 'Open Food Facts'}.`,
          }
        : {
            source: 'unavailable',
            label: 'Nutrition unavailable',
            databaseName: item.sourceName || 'Open Food Facts',
            barcode: item.barcode || null,
            sourceUrl: item.sourceUrl,
            note: `Product was found in ${item.sourceName || 'the database'}, but nutrition macros are incomplete for this entry.`,
          },
      profile,
      aiNote: null,
      language,
      voiceTone,
    });
    onEvaluationReady(evaluation);
  };

  return (
    <main className="mx-auto w-full max-w-7xl bg-white px-4 py-6 pb-24 sm:px-6 md:pb-12 lg:px-8">
      <div className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="text-xs font-medium text-ink-muted">
            Version 2 · On-device hand tracking · Manual capture & barcode lookup
          </p>
          <h1 className="mt-0.5 text-[28px] font-bold tracking-tight text-ink">
            Food Scanner
          </h1>
        </div>

        {/* Mode selector: Auto V2 vs Manual V1 */}
        <div
          role="group"
          aria-label="Scanner mode"
          className="inline-flex w-fit items-center gap-1 rounded-xl border border-line bg-[#F3F4F6] p-1"
        >
          <button
            type="button"
            aria-pressed={mode === 'auto'}
            onClick={() => switchMode('auto')}
            className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              mode === 'auto'
                ? 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-xs'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Auto Interaction (V2)
          </button>
          <button
            type="button"
            aria-pressed={mode === 'manual'}
            onClick={() => switchMode('manual')}
            className={`min-h-[36px] rounded-lg px-3.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 ${
              mode === 'manual'
                ? 'bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-xs'
                : 'text-ink-secondary hover:text-ink'
            }`}
          >
            Manual Scan (V1)
          </button>
        </div>
      </div>

      <div className="mt-6 grid items-start gap-5 lg:grid-cols-12">
        {/* Left column: Auto Interaction (V2) OR Manual Scan (V1) */}
        <section className="ui-card rounded-2xl p-5 sm:p-6 lg:col-span-7">
          {mode === 'auto' ? (
            <>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="text-base font-semibold text-ink">
                    Automatic hand-to-food detection
                  </h2>
                  <p className="mt-0.5 text-xs text-ink-muted">
                    State: <span className="font-mono font-medium text-ink">{autoTracker.metrics.state}</span>
                    {' · '}Hands: <span className="font-mono tabular-nums text-ink">{autoTracker.handCount}/2</span>
                    {' · '}Foods: <span className="font-mono tabular-nums text-ink">{autoTracker.foodCount}</span>
                    {autoTracker.metrics.targetProduct && (
                      <>
                        {' · '}Tracking:{' '}
                        <span className="font-medium text-ink">
                          {autoTracker.metrics.targetProduct.displayLabel}
                        </span>
                      </>
                    )}
                    {autoTracker.metrics.cooldownRemainingMs > 0 && (
                      <>
                        {' · '}Cooldown:{' '}
                        <span className="font-mono tabular-nums">
                          {(autoTracker.metrics.cooldownRemainingMs / 1000).toFixed(1)}s
                        </span>
                      </>
                    )}
                    {autoTracker.cameraState === 'active' && (
                      <>
                        {' · '}Audio:{' '}
                        <span className="font-medium text-ink">
                          {audioStatus === 'loading'
                            ? 'Loading'
                            : audioStatus === 'playing'
                              ? 'Playing'
                              : audioStatus === 'blocked'
                                ? 'Blocked'
                                : audioStatus === 'muted'
                                  ? 'Muted'
                                  : 'Ready'}
                        </span>
                      </>
                    )}
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <div
                    role="group"
                    aria-label="Voice language"
                    className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-canvas p-0.5"
                  >
                    <button
                      type="button"
                      aria-pressed={language === 'en'}
                      onClick={() => onChangeLanguage('en')}
                      className={`min-h-[28px] rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        language === 'en'
                          ? 'bg-accent text-white'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      EN
                    </button>
                    <button
                      type="button"
                      aria-pressed={language === 'ta'}
                      onClick={() => onChangeLanguage('ta')}
                      className={`min-h-[28px] rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        language === 'ta'
                          ? 'bg-accent text-white'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      தமிழ்
                    </button>
                  </div>
                  <div
                    role="group"
                    aria-label="Voice tone"
                    className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-canvas p-0.5"
                  >
                    <button
                      type="button"
                      aria-pressed={voiceTone === 'professional'}
                      onClick={() => onChangeVoiceTone('professional')}
                      className={`min-h-[28px] rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        voiceTone === 'professional'
                          ? 'bg-ink text-white'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Pro
                    </button>
                    <button
                      type="button"
                      aria-pressed={voiceTone === 'funny'}
                      onClick={() => onChangeVoiceTone('funny')}
                      className={`min-h-[28px] rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        voiceTone === 'funny'
                          ? 'bg-accent text-white'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Funny
                    </button>
                  </div>
                  <div
                    role="group"
                    aria-label="Power mode"
                    className="inline-flex items-center gap-0.5 rounded-lg border border-line bg-canvas p-0.5"
                  >
                    <button
                      type="button"
                      aria-pressed={autoTracker.powerMode === 'eco'}
                      onClick={() => autoTracker.setPowerMode('eco')}
                      className={`min-h-[28px] rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        autoTracker.powerMode === 'eco'
                          ? 'bg-ok text-white'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Eco
                    </button>
                    <button
                      type="button"
                      aria-pressed={autoTracker.powerMode === 'balanced'}
                      onClick={() => autoTracker.setPowerMode('balanced')}
                      className={`min-h-[28px] rounded-md px-2.5 text-[11px] font-semibold transition-colors whitespace-nowrap ${
                        autoTracker.powerMode === 'balanced'
                          ? 'bg-ink text-white'
                          : 'text-ink-muted hover:text-ink'
                      }`}
                    >
                      Balanced
                    </button>
                  </div>
                  {(import.meta.env.DEV ||
                    (typeof window !== 'undefined' &&
                      new URLSearchParams(window.location.search).get('debug') === '1')) && (
                    <button
                      type="button"
                      onClick={onOpenDebugLab}
                      className="text-xs font-semibold text-accent hover:text-accent-hover whitespace-nowrap shrink-0"
                    >
                      Open Debug Lab
                    </button>
                  )}
                </div>
              </div>

              <div className="relative mt-4 aspect-[4/3] w-full overflow-hidden rounded-xl border border-line bg-ink">
                <video
                  ref={autoTracker.videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`h-full w-full object-cover ${autoTracker.cameraState === 'active' ? 'block' : 'hidden'}`}
                />
                <canvas
                  ref={autoTracker.canvasRef}
                  className={`pointer-events-none absolute inset-0 h-full w-full object-cover ${
                    autoTracker.cameraState === 'active' ? 'block' : 'hidden'
                  }`}
                />

                {autoTracker.cameraState !== 'active' && (
                  <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center text-white/90">
                    {autoTracker.cameraState === 'denied' ||
                    autoTracker.cameraState === 'unavailable' ||
                    autoTracker.cameraState === 'error' ? (
                      <CameraOff className="h-8 w-8 text-white/70" aria-hidden="true" />
                    ) : (
                      <CaptureRingIdlePreview language={language} />
                    )}
                    <p className="mt-3 text-sm font-medium">
                      {autoTracker.cameraState === 'requesting'
                        ? 'Requesting camera permission...'
                        : autoTracker.cameraState === 'denied'
                          ? 'Camera permission blocked'
                          : autoTracker.cameraState === 'unavailable'
                            ? 'Camera unavailable on this device'
                            : 'Start hands-free grasp detection'}
                    </p>
                    <p className="mt-1 max-w-sm text-xs text-white/70">
                      {autoTracker.cameraError ??
                        autoTracker.sleepReason ??
                        'Eco mode is on by default: skips AI when the scene is still and auto-stops after 2 min idle. For lowest battery use, choose Manual Scan.'}
                    </p>
                  </div>
                )}

                {autoTracker.cameraState === 'active' && (
                  <CaptureProgressRing
                    language={language}
                    onTapScan={autoTracker.triggerManualOverride}
                    disableTapScan={analyzing}
                    progress={
                      analyzing
                        ? {
                            ...autoTracker.captureProgress,
                            percent: 100,
                            phase: 'analyzing',
                            hintKey: 'preparing_audio',
                          }
                        : audioStatus === 'playing'
                          ? {
                              ...autoTracker.captureProgress,
                              percent: 100,
                              phase: 'speaking',
                              hintKey: 'playing_audio',
                            }
                          : analysisError
                            ? {
                                ...autoTracker.captureProgress,
                                percent: 0,
                                phase: 'retry',
                                hintKey: 'retry_clearer',
                              }
                            : autoTracker.captureProgress
                    }
                  />
                )}

                {autoTracker.lowLightWarning && autoTracker.cameraState === 'active' && (
                  <div className="absolute top-3 left-3 rounded-lg bg-caution px-3 py-1.5 text-xs font-medium text-white">
                    Poor lighting — detection accuracy may drop
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-wrap gap-2">
                {autoTracker.cameraState === 'active' ? (
                  <button
                    type="button"
                    onClick={autoTracker.stop}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-line bg-canvas px-4 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle"
                  >
                    <CameraOff className="h-4 w-4" aria-hidden="true" />
                    <span>Stop camera</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => void autoTracker.start()}
                    className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-accent px-5 text-xs font-semibold text-white transition-colors hover:bg-accent-hover"
                  >
                    <Camera className="h-4 w-4" aria-hidden="true" />
                    <span>Start Auto Detection</span>
                  </button>
                )}

                <button
                  type="button"
                  onClick={autoTracker.togglePaused}
                  aria-pressed={autoTracker.paused}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line bg-canvas px-3.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
                >
                  {autoTracker.paused ? (
                    <Play className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Pause className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{autoTracker.paused ? 'Resume' : 'Pause'}</span>
                </button>

                <button
                  type="button"
                  onClick={onToggleMute}
                  aria-pressed={muted}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line bg-canvas px-3.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
                >
                  {muted ? (
                    <VolumeX className="h-3.5 w-3.5" aria-hidden="true" />
                  ) : (
                    <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  )}
                  <span>{muted ? 'Muted' : 'Mute'}</span>
                </button>

                <button
                  type="button"
                  onClick={onTestAudio}
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line bg-canvas px-3.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
                >
                  <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Test audio</span>
                </button>

                <button
                  type="button"
                  disabled={analyzing || autoTracker.cameraState !== 'active'}
                  onClick={autoTracker.triggerManualOverride}
                  aria-label="Manual override — identify current frame and speak feedback"
                  className="inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border border-line bg-canvas px-3.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle disabled:opacity-50"
                >
                  <Zap className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Identify & speak</span>
                </button>

                <button
                  type="button"
                  onClick={autoTracker.resetState}
                  aria-label="Reset grasp state and cooldown"
                  className="inline-flex min-h-[44px] items-center justify-center rounded-xl border border-line bg-canvas px-3 text-ink-muted transition-colors hover:text-ink"
                >
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>

              {autoTracker.cameraState === 'active' && (
                <p className="mt-3 text-xs text-ink-muted">
                  {autoTracker.handModelStatus.status === 'loading' ||
                  autoTracker.foodModelStatus.status === 'loading'
                    ? 'Loading on-device hand & food models (takes a few seconds on first run)...'
                    : autoTracker.mlSleeping
                      ? 'Battery saver standby — scene is still, AI paused until motion resumes (auto-stops after 2 min idle).'
                      : autoTracker.handCount > 0 && autoTracker.foodCount === 0
                        ? 'Item in hand detected — hold steady ~1s for automatic scan, or tap Scan now.'
                        : autoTracker.foodCount > 0 && autoTracker.handCount === 0
                          ? 'Food detected — hold steady ~1s for instant spoken feedback.'
                          : autoTracker.foodCount > 0 && autoTracker.handCount > 0
                            ? 'Tracking hand and food together — hold steady ~1s for instant feedback.'
                            : 'Show any fruit, chocolate wrapper, snack packet, or meal anywhere in camera — no need to fit inside a circle.'}
                </p>
              )}

              {latestLiveResult && (
                <div
                  aria-live="polite"
                  className="mt-4 rounded-xl border border-line bg-canvas p-4"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="min-w-0">
                      <p className="text-[11px] font-medium text-ink-muted">
                        Latest live feedback ·{' '}
                        <span className="font-mono tabular-nums">
                          {Math.round(latestLiveResult.product.confidence * 100)}%
                        </span>{' '}
                        confidence
                      </p>
                      <h3 className="mt-0.5 truncate text-base font-semibold text-ink">
                        {latestLiveResult.product.productName}
                      </h3>
                    </div>
                    <span
                      className={`shrink-0 rounded-md px-2.5 py-1 text-[11px] font-semibold ${
                        latestLiveResult.verdict === 'suitable'
                          ? 'bg-ok-soft text-ok'
                          : latestLiveResult.verdict === 'caution'
                            ? 'bg-caution-soft text-caution'
                            : latestLiveResult.verdict === 'avoid'
                              ? 'bg-danger-soft text-danger'
                              : 'bg-surface-subtle text-ink-muted'
                      }`}
                    >
                      {latestLiveResult.verdictLabel}
                    </span>
                  </div>

                  <p className="mt-2 font-mono text-[11px] tabular-nums text-ink-muted">
                    {formatNutrientPreview(latestLiveResult.nutrition.caloriesKcal, 'kcal')} ·{' '}
                    {formatNutrientPreview(latestLiveResult.nutrition.sugarsG, 'g sugar')} ·{' '}
                    {formatNutrientPreview(latestLiveResult.nutrition.fiberG, 'g fiber')} ·{' '}
                    {formatNutrientPreview(latestLiveResult.nutrition.proteinG, 'g pro')}
                  </p>

                  <p className="mt-2 text-xs leading-relaxed text-ink">
                    {latestLiveResult.spokenMessage}
                  </p>

                  {latestLiveResult.product.confidence < 0.72 && (
                    <div className="mt-2.5 flex flex-wrap items-center justify-between gap-2 rounded-lg border border-caution/30 bg-caution-soft px-3 py-2 text-[11px] text-caution">
                      <span>
                        {latestLiveResult.aiNote?.trim() ||
                          'Not 100% sure on that angle — hold the front label closer and tap Scan again.'}
                      </span>
                      <button
                        type="button"
                        onClick={() => {
                          lastFailureAtRef.current = 0;
                          autoTracker.triggerManualOverride();
                        }}
                        className="shrink-0 font-semibold underline underline-offset-2 hover:opacity-80"
                      >
                        Scan again
                      </button>
                    </div>
                  )}

                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => onReplayAudio(latestLiveResult.spokenMessage)}
                      className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle"
                    >
                      <Volume2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Replay audio</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => onOpenEvaluation(latestLiveResult)}
                      className="inline-flex min-h-[36px] items-center rounded-lg px-3 text-xs font-semibold text-accent transition-colors hover:bg-accent-soft"
                    >
                      View full details
                    </button>
                    {onAddToCompare && (
                      <button
                        type="button"
                        onClick={() =>
                          onAddToCompare({
                            barcode: latestLiveResult.product.barcode ?? `live-${Date.now()}`,
                            productName: latestLiveResult.product.productName,
                            brand: latestLiveResult.product.brand,
                            category: latestLiveResult.product.category,
                            ingredientsText: latestLiveResult.product.ingredientsText,
                            allergens: latestLiveResult.product.detectedAllergens,
                            nutrition: latestLiveResult.nutrition,
                            sourceUrl: latestLiveResult.provenance.sourceUrl,
                            imageUrl: null,
                            hasCompleteMacros: latestLiveResult.provenance.source !== 'unavailable',
                            sourceName: latestLiveResult.provenance.databaseName ?? undefined,
                          })
                        }
                        className="inline-flex min-h-[36px] items-center gap-1 rounded-lg border border-line bg-surface px-3 text-xs font-semibold text-ink transition-colors hover:border-accent hover:text-accent"
                      >
                        <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                        <span>Compare</span>
                      </button>
                    )}
                  </div>
                </div>
              )}

              {(autoTracker.handModelStatus.error || autoTracker.foodModelStatus.error) && (
                <div
                  role="alert"
                  className="mt-4 flex items-start gap-2.5 rounded-xl border border-danger/25 bg-danger-soft p-3.5 text-xs leading-relaxed text-danger"
                >
                  <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                  <div className="space-y-1">
                    {autoTracker.handModelStatus.error && <p>{autoTracker.handModelStatus.error}</p>}
                    {autoTracker.foodModelStatus.error && <p>{autoTracker.foodModelStatus.error}</p>}
                  </div>
                </div>
              )}

              {audioStatus === 'blocked' && (
                <div
                  role="alert"
                  className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-caution/40 bg-caution-soft px-3.5 py-2.5 text-xs text-caution"
                >
                  <span>Your browser paused automatic audio. Tap to enable spoken alerts.</span>
                  <button
                    type="button"
                    onClick={onTestAudio}
                    className="rounded-lg bg-caution px-3 py-1.5 text-xs font-semibold text-white"
                  >
                    Enable audio
                  </button>
                </div>
              )}

              {audioStatus === 'error' && audioError && (
                <div
                  role="alert"
                  className="mt-3 flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft px-3.5 py-2.5 text-xs text-danger"
                >
                  <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{audioError}</span>
                </div>
              )}

              {muted && (
                <p className="mt-3 text-xs font-medium text-caution">
                  Audio feedback is muted. Tap Mute above to hear spoken guidance automatically.
                </p>
              )}

              <p className="mt-3 text-[11px] leading-relaxed text-ink-muted">
                Tip: Camera stays live after each spoken result—show one item (like an apple), then
                swap to another (like a guava) after ~2s to trigger the next readout automatically.
              </p>
            </>
          ) : (
            <>
              <div className="flex items-center justify-between gap-3">
                <h2 className="text-base font-semibold text-ink">Manual camera preview</h2>
                {cameraStatus === 'active' && (
                  <button
                    type="button"
                    onClick={() => {
                      stopManualCamera();
                      setCameraStatus('idle');
                    }}
                    className="min-h-[36px] rounded-lg border border-line px-3 text-xs font-medium text-ink-muted transition-colors hover:text-ink"
                  >
                    Stop camera
                  </button>
                )}
              </div>

              <div className="relative mt-4 aspect-[4/3] w-full overflow-hidden rounded-xl border border-line bg-ink">
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`h-full w-full object-cover ${cameraStatus === 'active' ? 'block' : 'hidden'}`}
                />

                {cameraStatus !== 'active' && capturedPreview && (
                  <img
                    src={capturedPreview}
                    alt="Captured food preview"
                    className="h-full w-full object-cover"
                  />
                )}

                {cameraStatus !== 'active' && !capturedPreview && (
                  <div className="flex h-full w-full flex-col items-center justify-center px-6 text-center text-white/90">
                    {cameraStatus === 'denied' ||
                    cameraStatus === 'unavailable' ||
                    cameraStatus === 'error' ? (
                      <CameraOff className="h-8 w-8 text-white/70" aria-hidden="true" />
                    ) : (
                      <Camera className="h-8 w-8 text-white/70" aria-hidden="true" />
                    )}
                    <p className="mt-3 text-sm font-medium">
                      {cameraStatus === 'requesting'
                        ? 'Requesting camera permission...'
                        : cameraStatus === 'denied'
                          ? 'Camera permission blocked'
                          : cameraStatus === 'unavailable'
                            ? 'Camera unavailable on this device'
                            : cameraStatus === 'error'
                              ? 'Camera preview failed'
                              : 'Enable camera to scan food live'}
                    </p>
                    <p className="mt-1 max-w-xs text-xs text-white/70">
                      {cameraError ??
                        'Point at the front of the package or the Nutrition Facts label for best results.'}
                    </p>
                  </div>
                )}

                {analyzing && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-ink/75 px-6 text-center text-white backdrop-blur-xs">
                    <Loader2 className="h-7 w-7 animate-spin" aria-hidden="true" />
                    <p className="mt-3 text-sm font-semibold">Identifying food product...</p>
                    <p className="mt-1 text-xs text-white/80">
                      Checking image with Gemini and cross-referencing Open Food Facts when possible.
                    </p>
                  </div>
                )}

                {lastIdentifiedBanner && !analyzing && (
                  <div className="absolute right-3 bottom-3 left-3 rounded-lg bg-ink/85 px-4 py-2.5 text-xs text-white backdrop-blur-xs">
                    <span className="font-semibold">{lastIdentifiedBanner.name}</span>
                    <span aria-hidden="true"> · </span>
                    <span className="font-mono tabular-nums">
                      {lastIdentifiedBanner.confidencePct}%
                    </span>{' '}
                    confidence ({lastIdentifiedBanner.confidenceLabel})
                  </div>
                )}
              </div>

              <div className="mt-4 flex flex-col gap-3 sm:flex-row">
                {cameraStatus === 'active' ? (
                  <button
                    type="button"
                    disabled={analyzing}
                    onClick={() => void handleCaptureFrame()}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
                  >
                    <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>Scan Food</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    disabled={analyzing || cameraStatus === 'requesting'}
                    onClick={() => void startManualCamera()}
                    className="inline-flex min-h-[48px] flex-1 items-center justify-center gap-2 rounded-xl bg-accent px-5 text-sm font-semibold text-white transition-colors hover:bg-accent-hover disabled:opacity-60"
                  >
                    <Camera className="h-4 w-4 shrink-0" aria-hidden="true" />
                    <span>{cameraStatus === 'requesting' ? 'Opening camera...' : 'Enable Camera'}</span>
                  </button>
                )}

                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => {
                    onUnlockAudio();
                    fileInputRef.current?.click();
                  }}
                  className="inline-flex min-h-[48px] items-center justify-center gap-2 rounded-xl border border-line bg-canvas px-5 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle disabled:opacity-60"
                >
                  <Upload className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>Upload photo</span>
                </button>
              </div>
            </>
          )}

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            capture="environment"
            onChange={handleFileChange}
            className="hidden"
            aria-label="Upload food product photo"
          />

          {analysisError && (
            <div
              role="status"
              aria-live="polite"
              className="mt-4 flex flex-wrap items-start justify-between gap-3 rounded-xl border border-caution/30 bg-caution-soft p-3.5 text-xs leading-relaxed text-caution"
            >
              <div className="flex min-w-0 flex-1 items-start gap-2.5">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
                <div className="space-y-0.5">
                  <p className="font-semibold">
                    {language === 'ta'
                      ? 'உணவுப் பொருளை சற்று தெளிவாகக் காட்டவும்'
                      : 'Need a clearer view'}
                  </p>
                  <p>{analysisError}</p>
                </div>
              </div>
              {mode === 'auto' && autoTracker.cameraState === 'active' && (
                <button
                  type="button"
                  disabled={analyzing}
                  onClick={() => {
                    lastFailureAtRef.current = 0;
                    autoTracker.triggerManualOverride();
                  }}
                  className="shrink-0 rounded-lg bg-caution px-3 py-1.5 text-xs font-semibold text-white transition-opacity hover:opacity-90 disabled:opacity-50"
                >
                  {language === 'ta' ? 'மீண்டும் முயற்சிக்க' : 'Try again'}
                </button>
              )}
            </div>
          )}
        </section>

        {/* Right column: Indian Food Reference + Open Food Facts Database / Barcode Search */}
        <section className="ui-card rounded-2xl p-5 sm:p-6 lg:col-span-5">
          <h2 className="text-base font-bold text-ink">Search nutrition database</h2>
          <p className="mt-1 text-xs leading-relaxed text-ink-secondary">
            {catalogTotalCount
              ? `Search ${catalogTotalCount.toLocaleString('en-US')}+ verified fruits, vegetables, meals, snacks, sweets, and groceries`
              : 'Browse verified fruits, vegetables, meals, snacks, sweets, and groceries'}{' '}
            (IFCT 2017 · INDB · Open Food Facts · USDA), or enter any barcode.
          </p>

          <form onSubmit={(e) => void handleLookupSubmit(e)} className="mt-4 flex gap-2">
            <label htmlFor="nutrition-search-input" className="sr-only">
              Product name, Tamil name, or barcode
            </label>
            <input
              id="nutrition-search-input"
              type="text"
              value={searchQuery}
              onChange={(e) => {
                setSearchQuery(e.target.value);
                if (searchError) setSearchError(null);
              }}
              placeholder="e.g. idli, dhokla, ragi, barcode"
              className="min-h-[44px] flex-1 rounded-xl border border-line bg-white px-3.5 text-sm text-ink placeholder:text-ink-muted/75 focus:border-accent"
            />
            <button
              type="submit"
              disabled={searching}
              className="inline-flex min-h-[44px] shrink-0 items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#2563EB] to-[#4F46E5] px-4 text-xs font-semibold text-white shadow-xs transition-all hover:from-[#1D4ED8] hover:to-[#4338CA] disabled:opacity-60"
            >
              {searching ? (
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              ) : (
                <Search className="h-4 w-4" aria-hidden="true" />
              )}
              <span>Search</span>
            </button>
          </form>

          <div
            role="group"
            aria-label="Browse Indian foods by region or category"
            className="mt-3 flex flex-wrap gap-1.5"
          >
            {INDIAN_FILTER_CHIPS.map((chip, idx) => {
              const isSelected = activeFilterId === chip.id;
              const chipPalette = [
                'border-[#BFDBFE] bg-[#EFF6FF] text-[#1D4ED8]',
                'border-[#DDD6FE] bg-[#F5F3FF] text-[#6D28D9]',
                'border-[#FED7AA] bg-[#FFF7ED] text-[#C2410C]',
                'border-[#A7F3D0] bg-[#ECFDF5] text-[#047857]',
                'border-[#FECDD3] bg-[#FFF1F2] text-[#BE123C]',
                'border-[#99F6E4] bg-[#F0FDFA] text-[#0F766E]',
              ][idx % 6];
              return (
                <button
                  key={chip.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => handleSelectFilterChip(chip)}
                  className={`min-h-[28px] rounded-full border px-2.5 text-[11px] font-semibold transition-all whitespace-nowrap ${
                    isSelected
                      ? 'border-[#2563EB] bg-gradient-to-r from-[#2563EB] to-[#4F46E5] text-white shadow-xs'
                      : `${chipPalette} hover:opacity-85`
                  }`}
                >
                  {chip.label}
                </button>
              );
            })}
          </div>

          {searchError && (
            <div
              role="alert"
              className="mt-3 flex items-start gap-2 rounded-xl border border-danger/25 bg-danger-soft p-3 text-xs text-danger"
            >
              <AlertCircle className="mt-0.5 h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>{searchError}</span>
            </div>
          )}

          {searchResults === null && !searching && (
            <div className="mt-5 border-t border-line pt-4">
              <p className="text-xs font-medium text-ink-muted">Try a quick lookup</p>
              <div className="mt-2.5 flex flex-wrap gap-2">
                {QUICK_LOOKUP_TERMS.map((term) => (
                  <button
                    key={term}
                    type="button"
                    onClick={() => {
                      setSearchQuery(term);
                      setActiveFilterId('all');
                      void runDatabaseSearch(term, INDIAN_FILTER_CHIPS[0]);
                    }}
                    className="min-h-[34px] rounded-lg border border-line bg-canvas px-3 text-xs font-medium text-ink-muted transition-colors hover:border-accent/50 hover:text-ink"
                  >
                    {term}
                  </button>
                ))}
              </div>
            </div>
          )}

          {searching && (
            <div className="mt-6 flex items-center justify-center gap-2 py-8 text-xs text-ink-muted">
              <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
              <span>Searching nutrition databases...</span>
            </div>
          )}

          {searchResults !== null && !searching && (
            <div className="mt-5 border-t border-line pt-4">
              {searchResults.length === 0 ? (
                <p className="py-4 text-center text-xs text-ink-muted">
                  No matching foods found. Try a broader name, switch the region filter to All, or
                  check barcode digits.
                </p>
              ) : (
                <>
                  <p className="text-xs text-ink-muted">
                    <span className="font-mono tabular-nums">{searchResults.length}</span>{' '}
                    {searchResults.length === 1 ? 'result' : 'results'} from{' '}
                    {searchSourceLabel || searchResults[0]?.sourceName || 'nutrition database'}
                  </p>
                  <ul className="mt-3 max-h-[380px] divide-y divide-line overflow-y-auto rounded-xl border border-line">
                    {searchResults.map((item, idx) => (
                      <li key={`${item.barcode || item.productName}-${idx}`}>
                        <button
                          type="button"
                          onClick={() => handleSelectLookupItem(item)}
                          className="flex w-full items-start justify-between gap-3 px-4 py-3 text-left transition-colors hover:bg-canvas"
                        >
                          <div className="min-w-0">
                            <p className="truncate text-sm font-semibold text-ink">
                              {item.productName}
                            </p>
                            <p className="mt-0.5 truncate text-xs text-ink-muted">
                              {item.brand ?? 'Unlisted brand'}
                              {item.barcode
                                ? ` · ${item.barcode}`
                                : item.category
                                  ? ` · ${item.category}`
                                  : ''}
                            </p>
                            <p className="mt-1 truncate font-mono text-[10.5px] tabular-nums text-ink-muted">
                              {formatNutrientPreview(item.nutrition.caloriesKcal, 'kcal').replace(' ', '')} ·{' '}
                              {formatNutrientPreview(item.nutrition.proteinG, 'g pro').replace(' ', '')} ·{' '}
                              {formatNutrientPreview(item.nutrition.sugarsG, 'g sug').replace(' ', '')} ·{' '}
                              {formatNutrientPreview(item.nutrition.sodiumMg, 'mg Na').replace(' ', '')}
                            </p>
                          </div>
                          <span className="shrink-0 self-center text-xs font-semibold text-accent">
                            Evaluate
                          </span>
                        </button>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          )}
        </section>
      </div>
    </main>
  );
}
