import { useState } from 'react';
import { Dna, Pencil, ShieldCheck, Trash2, Volume2 } from 'lucide-react';
import { GUIDANCE_DISCLAIMER } from '../lib/constants';
import { classifyVitals } from '../lib/vitalsGuidance';
import { AppLanguage, HealthProfile, VoiceTone } from '../types/health';

interface ProfileViewProps {
  profile: HealthProfile;
  historyCount: number;
  language: AppLanguage;
  voiceTone: VoiceTone;
  activeVoiceName: string | null;
  audioError?: string | null;
  onChangeLanguage: (language: AppLanguage) => void;
  onChangeVoiceTone: (tone: VoiceTone) => void;
  onTestVoice: () => void;
  onEditProfile: () => void;
  onOpenGenetic: () => void;
  onClearHistory: () => void;
  onClearAllData: () => void;
}

export function ProfileView({
  profile,
  historyCount,
  language,
  voiceTone,
  activeVoiceName,
  audioError,
  onChangeLanguage,
  onChangeVoiceTone,
  onTestVoice,
  onEditProfile,
  onOpenGenetic,
  onClearHistory,
  onClearAllData,
}: ProfileViewProps) {
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmResetAll, setConfirmResetAll] = useState(false);
  const vitalBadges = classifyVitals(profile.vitals);
  const familyHistory = profile.familyHistory ?? [];

  const updatedLabel = (() => {
    try {
      return new Intl.DateTimeFormat(undefined, {
        month: 'short',
        day: 'numeric',
        year: 'numeric',
      }).format(new Date(profile.updatedAt));
    } catch {
      return profile.updatedAt;
    }
  })();

  const sections = [
    { label: 'Health conditions', items: profile.conditions },
    { label: 'Health goals', items: profile.goals },
    { label: 'Allergies', items: profile.allergies },
    { label: 'Dietary preferences', items: profile.dietaryPreferences },
  ];

  const initials = (profile.name.trim() || 'G').slice(0, 1).toUpperCase();

  return (
    <main className="mx-auto w-full max-w-7xl px-4 py-6 pb-24 sm:px-6 lg:px-8">
      {/* Enterprise Profile Header Card */}
      <section className="flex flex-col gap-4 rounded-xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)] sm:flex-row sm:items-center sm:justify-between sm:px-6">
        <div className="flex items-center gap-4">
          <span
            className="flex h-12 w-12 shrink-0 items-center justify-center rounded-lg border border-accent/20 bg-accent-soft text-lg font-semibold text-accent"
            aria-hidden="true"
          >
            {initials}
          </span>
          <div>
            <h1 className="text-2xl font-semibold tracking-tight text-ink">{profile.name}</h1>
            <p className="mt-0.5 text-[13px] text-ink-muted">
              Age <span className="font-mono font-medium tabular-nums text-ink">{profile.age}</span>
              <span aria-hidden="true"> · </span>
              <span>{vitalBadges.length} readings</span>
              <span aria-hidden="true"> · </span>
              <span>{familyHistory.length} family history</span>
              <span aria-hidden="true"> · </span>
              <span>Updated {updatedLabel}</span>
            </p>
          </div>
        </div>

        <button
          type="button"
          onClick={onEditProfile}
          className="inline-flex min-h-[38px] w-fit shrink-0 items-center gap-2 rounded-lg bg-accent px-4 text-[13px] font-semibold text-white transition-colors hover:bg-accent-hover"
        >
          <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
          <span>Edit profile</span>
        </button>
      </section>

      <div className="mt-6 grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <section className="rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="border-b border-line px-5 py-4">
              <h2 className="text-[15px] font-semibold text-ink">Personal focus &amp; preferences</h2>
            </div>

            <dl className="grid gap-x-8 gap-y-5 p-5 sm:grid-cols-2">
              {sections.map(({ label, items }) => (
                <div key={label}>
                  <dt className="text-xs font-medium text-ink-muted">{label}</dt>
                  <dd className="mt-1 text-sm leading-relaxed text-ink">
                    {items.length > 0 ? items.join(', ') : 'None selected'}
                  </dd>
                </div>
              ))}
            </dl>
          </section>

          <section className="overflow-hidden rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div>
                <h2 className="text-[15px] font-semibold text-ink">Health readings &amp; vitals</h2>
                <p className="mt-0.5 text-xs text-ink-muted">
                  {profile.vitals?.measuredAt
                    ? `Latest reading date: ${profile.vitals.measuredAt}`
                    : 'Optional HbA1c, blood sugar, BP, cholesterol, TSH, uric acid & BMI'}
                </p>
              </div>
              <button
                type="button"
                onClick={onEditProfile}
                className="text-xs font-semibold text-accent hover:text-accent-hover"
              >
                {vitalBadges.length > 0 ? 'Update readings' : 'Add readings'}
              </button>
            </div>

            {vitalBadges.length === 0 ? (
              <p className="p-5 text-[13px] leading-relaxed text-ink-muted">
                No readings entered yet. Add your HbA1c, fasting or post-meal sugar, blood
                pressure, cholesterol, TSH, or uric acid to tighten scan alerts automatically.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full border-collapse text-left text-[13px]">
                  <thead>
                    <tr className="border-b border-line bg-canvas/70 text-xs font-medium text-ink-muted">
                      <th className="px-5 py-2.5 font-medium">Reading</th>
                      <th className="px-4 py-2.5 text-right font-medium">Value</th>
                      <th className="px-5 py-2.5 text-right font-medium">Range status</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-line">
                    {vitalBadges.map((badge) => {
                      const toneText =
                        badge.status === 'high'
                          ? 'text-danger'
                          : badge.status === 'elevated' || badge.status === 'low'
                            ? 'text-caution'
                            : 'text-ok';
                      return (
                        <tr key={badge.id}>
                          <td className="px-5 py-3 font-medium text-ink">{badge.label}</td>
                          <td className="px-4 py-3 text-right font-mono font-semibold tabular-nums text-ink">
                            {badge.valueText}
                          </td>
                          <td className={`px-5 py-3 text-right text-xs font-semibold ${toneText}`}>
                            {badge.statusLabel}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-xl border border-line bg-surface shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex flex-wrap items-center justify-between gap-3 border-b border-line px-5 py-4">
              <div className="flex items-center gap-2">
                <Dna className="h-4 w-4 text-accent" aria-hidden="true" />
                <h2 className="text-[15px] font-semibold text-ink">
                  Family history (Genetic Awareness)
                </h2>
              </div>
              <button
                type="button"
                onClick={onOpenGenetic}
                className="text-xs font-semibold text-accent hover:text-accent-hover"
              >
                Manage avoid list
              </button>
            </div>
            <div className="p-5">
              <p className="text-sm leading-relaxed text-ink">
                {familyHistory.length > 0 ? familyHistory.join(', ') : 'None listed yet'}
              </p>
              <p className="mt-1.5 text-xs text-ink-muted">
                Foods linked to these family conditions are flagged automatically during scans and
                in your spoken feedback.
              </p>
            </div>
          </section>
        </div>

        <section className="space-y-6 lg:col-span-4">
          <div className="rounded-xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <h2 className="text-[15px] font-semibold text-ink">Voice settings</h2>
            <p className="mt-1 text-xs leading-relaxed text-ink-muted">
              Choose your spoken language and personality style for food feedback.
            </p>
            <div
              role="group"
              aria-label="Spoken feedback language"
              className="mt-3.5 grid grid-cols-2 gap-2"
            >
              <button
                type="button"
                aria-pressed={language === 'en'}
                onClick={() => onChangeLanguage('en')}
                className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  language === 'en'
                    ? 'border-accent bg-accent text-white'
                    : 'border-line bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                }`}
              >
                English
              </button>
              <button
                type="button"
                aria-pressed={language === 'ta'}
                onClick={() => onChangeLanguage('ta')}
                className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  language === 'ta'
                    ? 'border-accent bg-accent text-white'
                    : 'border-line bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                }`}
              >
                தமிழ் (Tamil)
              </button>
            </div>

            <p className="mt-4 text-xs font-medium text-ink-muted">Voice style</p>
            <div
              role="group"
              aria-label="Voice style"
              className="mt-1.5 grid grid-cols-2 gap-2"
            >
              <button
                type="button"
                aria-pressed={voiceTone === 'professional'}
                onClick={() => onChangeVoiceTone('professional')}
                className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  voiceTone === 'professional'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                }`}
              >
                Professional
              </button>
              <button
                type="button"
                aria-pressed={voiceTone === 'funny'}
                onClick={() => onChangeVoiceTone('funny')}
                className={`min-h-[38px] rounded-lg border px-3 text-xs font-semibold transition-colors ${
                  voiceTone === 'funny'
                    ? 'border-accent bg-accent-soft text-accent'
                    : 'border-line bg-surface text-ink-secondary hover:bg-surface-subtle hover:text-ink'
                }`}
              >
                Funny
              </button>
            </div>
            <p className="mt-2 text-xs leading-relaxed text-ink-muted">
              {voiceTone === 'funny'
                ? `Playful reminders using your name (${profile.name}) — great for catching high sugar or salty foods.`
                : 'Calm, direct nutrition guidance suited for everyday scanning.'}
            </p>

            <p className="mt-3 border-t border-line pt-3 text-xs text-ink-muted">
              Neural voice:{' '}
              <span className="font-medium text-ink">
                {activeVoiceName ??
                  (language === 'ta'
                    ? 'ta-IN-PallaviNeural (Neural)'
                    : 'en-US-AriaNeural (Neural)')}
              </span>
            </p>
            <button
              type="button"
              onClick={onTestVoice}
              className="mt-3 inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-line bg-surface px-3.5 text-xs font-medium text-ink transition-colors hover:bg-surface-subtle"
            >
              <Volume2 className="h-3.5 w-3.5 text-ink-muted" aria-hidden="true" />
              <span>{language === 'ta' ? 'குரலைச் சோதிக்க' : 'Test voice'}</span>
            </button>
            {audioError && (
              <p role="alert" className="mt-2.5 text-xs leading-relaxed text-danger">
                {audioError}
              </p>
            )}
          </div>

          <div className="rounded-xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <h2 className="text-[15px] font-semibold text-ink">Detection engine</h2>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              On-device hand and food tracking runs locally and calls vision analysis only when a
              steady item is shown or when you tap Scan.
            </p>
          </div>

          <div className="rounded-xl border border-line bg-surface p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]">
            <div className="flex items-center gap-2">
              <ShieldCheck className="h-4 w-4 text-accent" aria-hidden="true" />
              <h2 className="text-[15px] font-semibold text-ink">Privacy &amp; device data</h2>
            </div>
            <p className="mt-1.5 text-xs leading-relaxed text-ink-muted">
              Your profile, family history, vitals, and{' '}
              <span className="font-mono tabular-nums text-ink">{historyCount}</span> saved{' '}
              {historyCount === 1 ? 'evaluation' : 'evaluations'} stay strictly in this browser.
            </p>

            {historyCount > 0 && !confirmClear && (
              <button
                type="button"
                onClick={() => setConfirmClear(true)}
                className="mt-4 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-line bg-surface px-4 text-xs font-medium text-ink transition-colors hover:border-danger/40 hover:bg-danger-soft hover:text-danger"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear scan history</span>
              </button>
            )}

            {confirmClear && (
              <div className="mt-4 space-y-2.5 rounded-lg border border-danger/25 bg-danger-soft p-3.5">
                <p className="text-xs font-medium text-danger">
                  Remove all {historyCount} saved scans from this device?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      onClearHistory();
                      setConfirmClear(false);
                    }}
                    className="min-h-[34px] rounded-lg bg-danger px-3.5 text-xs font-semibold text-white"
                  >
                    Confirm clear
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmClear(false)}
                    className="min-h-[34px] rounded-lg border border-line bg-surface px-3.5 text-xs font-medium text-ink"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}

            {!confirmResetAll ? (
              <button
                type="button"
                onClick={() => setConfirmResetAll(true)}
                className="mt-2.5 inline-flex min-h-[38px] w-full items-center justify-center gap-1.5 rounded-lg border border-danger/30 bg-surface px-4 text-xs font-semibold text-danger transition-colors hover:bg-danger-soft"
              >
                <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Clear profile &amp; all data</span>
              </button>
            ) : (
              <div className="mt-3 space-y-2.5 rounded-lg border border-danger/30 bg-danger-soft p-3.5">
                <p className="text-xs font-medium text-danger">
                  Delete your profile, vitals, family history, basket, and scan history from this
                  device?
                </p>
                <div className="flex gap-2">
                  <button
                    type="button"
                    onClick={() => {
                      setConfirmResetAll(false);
                      onClearAllData();
                    }}
                    className="min-h-[34px] rounded-lg bg-danger px-3.5 text-xs font-semibold text-white"
                  >
                    Delete all data
                  </button>
                  <button
                    type="button"
                    onClick={() => setConfirmResetAll(false)}
                    className="min-h-[34px] rounded-lg border border-line bg-surface px-3.5 text-xs font-medium text-ink"
                  >
                    Cancel
                  </button>
                </div>
              </div>
            )}
          </div>
        </section>
      </div>

      <p className="mt-8 text-xs leading-relaxed text-ink-muted">{GUIDANCE_DISCLAIMER}</p>
    </main>
  );
}
