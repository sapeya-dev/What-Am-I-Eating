import { FormEvent, useState } from 'react';
import { Check } from 'lucide-react';
import {
  ALLERGY_OPTIONS,
  APP_NAME,
  DIETARY_PREFERENCE_OPTIONS,
  FAMILY_DISEASE_OPTIONS,
  GUIDANCE_DISCLAIMER,
  HEALTH_CONDITION_OPTIONS,
  HEALTH_GOAL_OPTIONS,
} from '../lib/constants';
import { ProfileFormErrors, validateProfileInput } from '../lib/profileValidation';
import {
  computeBmi,
  validateVitalsInput,
  VitalsFormRaw,
  vitalsToFormRaw,
  VitalsValidationErrors,
} from '../lib/vitalsGuidance';
import { HealthProfile } from '../types/health';
import onboardingNutritionTable from '../assets/images/onboarding_nutrition_table_1798089109278.jpg';

interface OnboardingViewProps {
  initialProfile: HealthProfile | null;
  onSaveProfile: (profile: HealthProfile) => void;
  onCancel?: () => void;
}

const ONBOARDING_IMAGE = onboardingNutritionTable;

function toggleSelection(list: string[], value: string): string[] {
  return list.includes(value) ? list.filter((item) => item !== value) : [...list, value];
}

export function OnboardingView({ initialProfile, onSaveProfile, onCancel }: OnboardingViewProps) {
  const [name, setName] = useState(initialProfile?.name ?? '');
  const [ageRaw, setAgeRaw] = useState(initialProfile ? String(initialProfile.age) : '');
  const [conditions, setConditions] = useState<string[]>(initialProfile?.conditions ?? []);
  const [goals, setGoals] = useState<string[]>(initialProfile?.goals ?? []);
  const [allergies, setAllergies] = useState<string[]>(initialProfile?.allergies ?? []);
  const [dietaryPreferences, setDietaryPreferences] = useState<string[]>(
    initialProfile?.dietaryPreferences ?? [],
  );
  const [familyHistory, setFamilyHistory] = useState<string[]>(
    initialProfile?.familyHistory ?? [],
  );
  const [customFamily, setCustomFamily] = useState('');
  const [vitalsRaw, setVitalsRaw] = useState<VitalsFormRaw>(() =>
    vitalsToFormRaw(initialProfile?.vitals),
  );
  const [errors, setErrors] = useState<ProfileFormErrors>({});
  const [vitalErrors, setVitalErrors] = useState<VitalsValidationErrors>({});
  const [imgFailed, setImgFailed] = useState(false);

  const isEditing = Boolean(initialProfile);

  const updateVital = (field: keyof VitalsFormRaw, value: string) => {
    setVitalsRaw((prev) => ({ ...prev, [field]: value }));
    if (field in vitalErrors) {
      setVitalErrors((prev) => ({ ...prev, [field]: undefined }));
    }
  };

  const handleAddCustomFamily = () => {
    const cleaned = customFamily.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 60);
    if (!cleaned) return;
    if (!familyHistory.some((item) => item.toLowerCase() === cleaned.toLowerCase())) {
      setFamilyHistory((prev) => [...prev, cleaned]);
    }
    setCustomFamily('');
  };

  const previewBmi = (() => {
    const w = Number(vitalsRaw.weightKg);
    const h = Number(vitalsRaw.heightCm);
    if (!vitalsRaw.weightKg.trim() || !vitalsRaw.heightCm.trim()) return null;
    if (!Number.isFinite(w) || !Number.isFinite(h)) return null;
    return computeBmi({ weightKg: w, heightCm: h });
  })();

  const handleSubmit = (event: FormEvent) => {
    event.preventDefault();
    const validation = validateProfileInput(name, ageRaw);
    const vitalsValidation = validateVitalsInput(vitalsRaw);
    setErrors(validation.errors);
    setVitalErrors(vitalsValidation.errors);
    if (!validation.valid || validation.parsedAge === null || !vitalsValidation.valid) return;

    const pendingCustom = customFamily.replace(/[\r\n\t]+/g, ' ').trim().slice(0, 60);
    const nextFamily =
      pendingCustom &&
      !familyHistory.some((item) => item.toLowerCase() === pendingCustom.toLowerCase())
        ? [...familyHistory, pendingCustom]
        : familyHistory;

    onSaveProfile({
      name: name.trim(),
      age: validation.parsedAge,
      conditions,
      goals,
      allergies,
      dietaryPreferences,
      familyHistory: nextFamily,
      vitals: vitalsValidation.vitals,
      updatedAt: new Date().toISOString(),
    });
  };

  return (
    <main className="mx-auto w-full max-w-6xl px-4 py-6 sm:px-6 lg:px-8 lg:py-8">
      <div className="grid items-start gap-8 lg:grid-cols-12 lg:gap-10">
        {/* Left column: clear editorial context & calm food photography */}
        <section className="flex flex-col justify-between lg:col-span-5">
          <div>
            <p className="text-xs font-medium text-ink-muted">
              {isEditing ? 'Profile preferences' : 'Version 1 · Personal setup'}
            </p>
            <h1 className="mt-2 text-2xl font-semibold tracking-tight text-ink [text-wrap:balance] sm:text-3xl">
              {isEditing ? 'Update your health profile' : 'Personalize your food guidance'}
            </h1>
            <p className="mt-4 max-w-prose text-[15px] leading-relaxed text-ink-muted">
              Tell {APP_NAME} what matters most to you. When you scan a product or search its
              barcode, nutrition facts and ingredients are compared directly against your profile,
              family history, and health readings.
            </p>

            <div className="mt-6 overflow-hidden rounded-xl border border-line bg-surface-subtle">
              {!imgFailed ? (
                <img
                  src={ONBOARDING_IMAGE}
                  alt="Greek yogurt jar, fresh berries, and walnuts arranged on a clean pale stone surface"
                  referrerPolicy="no-referrer"
                  onError={() => setImgFailed(true)}
                  className="aspect-[4/3] w-full object-cover"
                />
              ) : (
                <div className="flex aspect-[4/3] w-full items-center justify-center bg-accent-soft px-6 text-center text-sm font-medium text-accent">
                  Fresh whole foods and clear nutrition labels
                </div>
              )}
            </div>
          </div>

          <div className="mt-6 border-t border-line pt-4 text-xs leading-relaxed text-ink-muted">
            <p>Stored locally in your browser. You can change these selections anytime.</p>
            <p className="mt-2">{GUIDANCE_DISCLAIMER}</p>
          </div>
        </section>

        {/* Right column: real validated onboarding form */}
        <section className="lg:col-span-7">
          <form
            onSubmit={handleSubmit}
            noValidate
            className="rounded-xl border border-line bg-surface p-5 sm:p-6"
          >
            <div className="grid gap-5 sm:grid-cols-3">
              <div className="sm:col-span-2">
                <label htmlFor="profile-name" className="block text-sm font-semibold text-ink">
                  Display name
                </label>
                <input
                  id="profile-name"
                  name="name"
                  type="text"
                  autoComplete="given-name"
                  value={name}
                  onChange={(e) => {
                    setName(e.target.value);
                    if (errors.name) setErrors((prev) => ({ ...prev, name: undefined }));
                  }}
                  placeholder="e.g. Maya"
                  aria-invalid={Boolean(errors.name)}
                  aria-describedby={errors.name ? 'profile-name-error' : undefined}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 text-sm text-ink placeholder:text-ink-muted/70 focus:border-accent"
                />
                {errors.name && (
                  <p id="profile-name-error" className="mt-1.5 text-xs font-medium text-danger">
                    {errors.name}
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="profile-age" className="block text-sm font-semibold text-ink">
                  Age
                </label>
                <input
                  id="profile-age"
                  name="age"
                  type="number"
                  inputMode="numeric"
                  min={1}
                  max={120}
                  value={ageRaw}
                  onChange={(e) => {
                    setAgeRaw(e.target.value);
                    if (errors.age) setErrors((prev) => ({ ...prev, age: undefined }));
                  }}
                  placeholder="e.g. 34"
                  aria-invalid={Boolean(errors.age)}
                  aria-describedby={errors.age ? 'profile-age-error' : undefined}
                  className="mt-1.5 min-h-[44px] w-full rounded-xl border border-line bg-canvas px-3.5 font-mono text-sm tabular-nums text-ink placeholder:font-sans placeholder:text-ink-muted/70 focus:border-accent"
                />
                {errors.age && (
                  <p id="profile-age-error" className="mt-1.5 text-xs font-medium text-danger">
                    {errors.age}
                  </p>
                )}
              </div>
            </div>

            <div className="mt-5 space-y-4">
              <OptionGroup
                legend="Health conditions"
                hint="Optional areas to keep in mind during nutrient comparisons"
                options={HEALTH_CONDITION_OPTIONS}
                selected={conditions}
                onToggle={(item) => setConditions((prev) => toggleSelection(prev, item))}
              />

              <OptionGroup
                legend="Health goals"
                hint="Guides which nutritional strengths and cautions are highlighted"
                options={HEALTH_GOAL_OPTIONS}
                selected={goals}
                onToggle={(item) => setGoals((prev) => toggleSelection(prev, item))}
              />

              <OptionGroup
                legend="Allergies"
                hint="Triggers clear caution alerts when matching text appears on labels"
                options={ALLERGY_OPTIONS}
                selected={allergies}
                onToggle={(item) => setAllergies((prev) => toggleSelection(prev, item))}
              />

              <OptionGroup
                legend="Dietary preferences"
                hint="Used to flag potential ingredient mismatches"
                options={DIETARY_PREFERENCE_OPTIONS}
                selected={dietaryPreferences}
                onToggle={(item) => setDietaryPreferences((prev) => toggleSelection(prev, item))}
              />

              <fieldset className="border-t border-line pt-4">
                <legend className="text-sm font-semibold text-ink">
                  Family history (Genetic Awareness)
                </legend>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Optional conditions in your family (e.g. thyroid, diabetes, BP) so we warn you
                  about trigger foods early.
                </p>
                <div className="mt-2 flex flex-wrap gap-2">
                  {FAMILY_DISEASE_OPTIONS.map((option) => {
                    const active = familyHistory.some(
                      (item) => item.toLowerCase() === option.toLowerCase(),
                    );
                    return (
                      <button
                        key={option}
                        type="button"
                        aria-pressed={active}
                        onClick={() =>
                          setFamilyHistory((prev) =>
                            prev.some((item) => item.toLowerCase() === option.toLowerCase())
                              ? prev.filter((item) => item.toLowerCase() !== option.toLowerCase())
                              : [...prev, option],
                          )
                        }
                        className={`inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border px-3 text-xs font-medium transition-colors ${
                          active
                            ? 'border-accent bg-accent-soft text-accent'
                            : 'border-line bg-canvas text-ink-muted hover:border-ink-muted/50 hover:text-ink'
                        }`}
                      >
                        {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
                        <span>{option}</span>
                      </button>
                    );
                  })}
                </div>
                <div className="mt-2.5 flex gap-2">
                  <input
                    type="text"
                    maxLength={60}
                    value={customFamily}
                    onChange={(e) => setCustomFamily(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        handleAddCustomFamily();
                      }
                    }}
                    placeholder="Add custom family condition (optional)"
                    aria-label="Add custom family condition"
                    className="min-h-[40px] flex-1 rounded-xl border border-line bg-canvas px-3 text-xs text-ink placeholder:text-ink-muted/70 focus:border-accent"
                  />
                  <button
                    type="button"
                    onClick={handleAddCustomFamily}
                    className="min-h-[40px] rounded-xl border border-line bg-surface px-3.5 text-xs font-semibold text-ink transition-colors hover:bg-surface-subtle"
                  >
                    Add
                  </button>
                </div>
                {familyHistory.some(
                  (item) =>
                    !(FAMILY_DISEASE_OPTIONS as readonly string[]).some(
                      (opt) => opt.toLowerCase() === item.toLowerCase(),
                    ),
                ) && (
                  <p className="mt-2 text-xs text-ink-muted">
                    Custom added:{' '}
                    <span className="font-medium text-ink">
                      {familyHistory
                        .filter(
                          (item) =>
                            !(FAMILY_DISEASE_OPTIONS as readonly string[]).some(
                              (opt) => opt.toLowerCase() === item.toLowerCase(),
                            ),
                        )
                        .join(', ')}
                    </span>
                  </p>
                )}
              </fieldset>

              <fieldset className="border-t border-line pt-4">
                <legend className="text-sm font-semibold text-ink">
                  Health readings &amp; vitals (optional)
                </legend>
                <p className="mt-0.5 text-xs text-ink-muted">
                  Stored only in your browser. Elevated readings automatically tighten sugar,
                  sodium, cholesterol, thyroid, or uric acid warnings.
                </p>

                <div className="mt-3 grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                  <VitalInput
                    id="vital-hba1c"
                    label="HbA1c"
                    unit="%"
                    placeholder="e.g. 5.6"
                    step="0.1"
                    value={vitalsRaw.hba1cPct}
                    error={vitalErrors.hba1cPct}
                    onChange={(v) => updateVital('hba1cPct', v)}
                  />
                  <VitalInput
                    id="vital-fbs"
                    label="Fasting sugar"
                    unit="mg/dL"
                    placeholder="e.g. 95"
                    step="1"
                    value={vitalsRaw.fastingBloodSugarMgDl}
                    error={vitalErrors.fastingBloodSugarMgDl}
                    onChange={(v) => updateVital('fastingBloodSugarMgDl', v)}
                  />
                  <VitalInput
                    id="vital-ppbs"
                    label="Post-meal sugar"
                    unit="mg/dL"
                    placeholder="e.g. 135"
                    step="1"
                    value={vitalsRaw.postMealBloodSugarMgDl}
                    error={vitalErrors.postMealBloodSugarMgDl}
                    onChange={(v) => updateVital('postMealBloodSugarMgDl', v)}
                  />
                  <VitalInput
                    id="vital-sys"
                    label="BP systolic"
                    unit="mmHg"
                    placeholder="e.g. 120"
                    step="1"
                    value={vitalsRaw.bpSystolic}
                    error={vitalErrors.bpSystolic}
                    onChange={(v) => updateVital('bpSystolic', v)}
                  />
                  <VitalInput
                    id="vital-dia"
                    label="BP diastolic"
                    unit="mmHg"
                    placeholder="e.g. 80"
                    step="1"
                    value={vitalsRaw.bpDiastolic}
                    error={vitalErrors.bpDiastolic}
                    onChange={(v) => updateVital('bpDiastolic', v)}
                  />
                  <VitalInput
                    id="vital-tsh"
                    label="Thyroid TSH"
                    unit="mIU/L"
                    placeholder="e.g. 2.5"
                    step="0.01"
                    value={vitalsRaw.tshMiuL}
                    error={vitalErrors.tshMiuL}
                    onChange={(v) => updateVital('tshMiuL', v)}
                  />
                  <VitalInput
                    id="vital-chol"
                    label="Total cholesterol"
                    unit="mg/dL"
                    placeholder="e.g. 180"
                    step="1"
                    value={vitalsRaw.totalCholesterolMgDl}
                    error={vitalErrors.totalCholesterolMgDl}
                    onChange={(v) => updateVital('totalCholesterolMgDl', v)}
                  />
                  <VitalInput
                    id="vital-ldl"
                    label="LDL cholesterol"
                    unit="mg/dL"
                    placeholder="e.g. 110"
                    step="1"
                    value={vitalsRaw.ldlCholesterolMgDl}
                    error={vitalErrors.ldlCholesterolMgDl}
                    onChange={(v) => updateVital('ldlCholesterolMgDl', v)}
                  />
                  <VitalInput
                    id="vital-uric"
                    label="Uric acid"
                    unit="mg/dL"
                    placeholder="e.g. 5.5"
                    step="0.1"
                    value={vitalsRaw.uricAcidMgDl}
                    error={vitalErrors.uricAcidMgDl}
                    onChange={(v) => updateVital('uricAcidMgDl', v)}
                  />
                  <VitalInput
                    id="vital-weight"
                    label="Weight"
                    unit="kg"
                    placeholder="e.g. 70"
                    step="0.1"
                    value={vitalsRaw.weightKg}
                    error={vitalErrors.weightKg}
                    onChange={(v) => updateVital('weightKg', v)}
                  />
                  <VitalInput
                    id="vital-height"
                    label="Height"
                    unit="cm"
                    placeholder="e.g. 170"
                    step="0.1"
                    value={vitalsRaw.heightCm}
                    error={vitalErrors.heightCm}
                    onChange={(v) => updateVital('heightCm', v)}
                  />
                  <div>
                    <label
                      htmlFor="vital-date"
                      className="block text-xs font-medium text-ink"
                    >
                      Reading date
                    </label>
                    <input
                      id="vital-date"
                      type="date"
                      value={vitalsRaw.measuredAt}
                      onChange={(e) => updateVital('measuredAt', e.target.value)}
                      className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 text-xs text-ink focus:border-accent"
                    />
                  </div>
                </div>
                {previewBmi !== null && (
                  <p className="mt-2.5 text-xs text-ink-muted">
                    Calculated BMI:{' '}
                    <span className="font-mono font-semibold tabular-nums text-ink">
                      {previewBmi.toFixed(1)}
                    </span>
                  </p>
                )}
              </fieldset>
            </div>

            <div className="mt-6 flex flex-col-reverse gap-3 border-t border-line pt-5 sm:flex-row sm:items-center sm:justify-end">
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="min-h-[44px] rounded-xl border border-line bg-surface px-5 text-sm font-medium text-ink transition-colors hover:bg-surface-subtle"
                >
                  Cancel
                </button>
              )}
              <button
                type="submit"
                className="min-h-[48px] rounded-xl bg-accent px-6 text-sm font-semibold text-white transition-colors hover:bg-accent-hover sm:min-h-[44px]"
              >
                {isEditing ? 'Save changes' : 'Save health profile'}
              </button>
            </div>
          </form>
        </section>
      </div>
    </main>
  );
}

interface OptionGroupProps {
  legend: string;
  hint: string;
  options: readonly string[];
  selected: string[];
  onToggle: (value: string) => void;
}

function OptionGroup({ legend, hint, options, selected, onToggle }: OptionGroupProps) {
  return (
    <fieldset>
      <legend className="text-sm font-semibold text-ink">{legend}</legend>
      <p className="mt-0.5 text-xs text-ink-muted">{hint}</p>
      <div className="mt-2 flex flex-wrap gap-2">
        {options.map((option) => {
          const active = selected.includes(option);
          return (
            <button
              key={option}
              type="button"
              aria-pressed={active}
              onClick={() => onToggle(option)}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3.5 text-xs font-medium transition-colors sm:text-[13px] ${
                active
                  ? 'border-accent bg-accent-soft text-accent'
                  : 'border-line bg-canvas text-ink-muted hover:border-ink-muted/50 hover:text-ink'
              }`}
            >
              {active && <Check className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
              <span>{option}</span>
            </button>
          );
        })}
      </div>
    </fieldset>
  );
}

interface VitalInputProps {
  id: string;
  label: string;
  unit: string;
  placeholder: string;
  step: string;
  value: string;
  error?: string;
  onChange: (value: string) => void;
}

function VitalInput({ id, label, unit, placeholder, step, value, error, onChange }: VitalInputProps) {
  return (
    <div>
      <label htmlFor={id} className="block text-xs font-medium text-ink">
        {label} <span className="text-ink-muted">({unit})</span>
      </label>
      <input
        id={id}
        type="number"
        inputMode="decimal"
        step={step}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        aria-invalid={Boolean(error)}
        aria-describedby={error ? `${id}-error` : undefined}
        className="mt-1 min-h-[40px] w-full rounded-xl border border-line bg-canvas px-3 font-mono text-xs tabular-nums text-ink placeholder:font-sans placeholder:text-ink-muted/70 focus:border-accent"
      />
      {error && (
        <p id={`${id}-error`} className="mt-1 text-[11px] font-medium text-danger">
          {error}
        </p>
      )}
    </div>
  );
}
