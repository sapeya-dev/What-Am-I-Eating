import { HealthProfile } from '../types/health';

export type HiddenTriggerGroup =
  | 'sugar'
  | 'sweetener'
  | 'sodium'
  | 'fat'
  | 'gluten'
  | 'dairy'
  | 'allergen'
  | 'digestive'
  | 'gout'
  | 'thyroid';

export interface HiddenTriggerWarning {
  id: string;
  group: HiddenTriggerGroup;
  severity: 'avoid' | 'caution' | 'info';
  title: string;
  detail: string;
  matchedTerms: string[];
  claimMismatch: boolean;
}

interface TriggerRule {
  id: string;
  group: HiddenTriggerGroup;
  label: string;
  keywords: string[];
  conditionMatchers: string[];
  goalMatchers?: string[];
  allergyMatchers?: string[];
  dietMatchers?: string[];
  alwaysFlag?: boolean;
  defaultSeverity: 'avoid' | 'caution' | 'info';
  explanation: string;
}

const ZERO_SUGAR_CLAIM_RE =
  /\b(zero\s*(?:added\s*)?sugar|0\s*(?:%|g)?\s*(?:added\s*)?sugar|no\s*(?:added\s*)?sugar|sugar[\s-]*free|unsweetened|diabetic[\s-]*friendly)\b/i;

const LOW_SODIUM_CLAIM_RE = /\b(low\s*sodium|reduced\s*sodium|no\s*msg|heart\s*healthy)\b/i;

const ZERO_FAT_CLAIM_RE = /\b(zero\s*trans\s*fat|0\s*trans\s*fat|cholesterol[\s-]*free|low\s*fat|diet|lite|light)\b/i;

const TRIGGER_RULES: TriggerRule[] = [
  {
    id: 'hidden-sugar-spikes',
    group: 'sugar',
    label: 'Hidden sugar / spike ingredients',
    keywords: [
      'sucrose',
      'glucose syrup',
      'liquid glucose',
      'high fructose corn syrup',
      'hfcs',
      'corn syrup',
      'dextrose',
      'maltodextrin',
      'fructose',
      'invert sugar',
      'maltose',
      'cane sugar',
      'brown sugar',
      'palm sugar',
      'coconut sugar',
      'jaggery',
      'gur',
      'honey',
      'molasses',
      'agave',
      'maple syrup',
      'rice syrup',
      'date syrup',
      'fruit juice concentrate',
      'malt extract',
      'caramel colour',
      'caramel color',
      'dextrin',
    ],
    conditionMatchers: ['diabetes', 'prediabetes', 'pcos', 'insulin', 'blood sugar', 'glucose'],
    goalMatchers: ['sugar', 'weight', 'low carb', 'keto'],
    alwaysFlag: true,
    defaultSeverity: 'caution',
    explanation:
      'These ingredients act as fast-absorbing sugars or high-glycemic starches that can raise blood sugar even when a front label looks healthy or says zero added sugar.',
  },
  {
    id: 'hidden-sugar-alcohols',
    group: 'sweetener',
    label: 'Sugar alcohols / artificial sweeteners',
    keywords: [
      'maltitol',
      'sorbitol',
      'xylitol',
      'mannitol',
      'polydextrose',
      'sucralose',
      'aspartame',
      'acesulfame',
      'saccharin',
    ],
    conditionMatchers: ['diabetes', 'prediabetes', 'digestive', 'ibs', 'gut', 'migraine'],
    goalMatchers: ['sugar', 'whole food', 'clean'],
    alwaysFlag: false,
    defaultSeverity: 'caution',
    explanation:
      'Often used in "zero sugar" snacks. Maltitol can still raise blood sugar moderately, and sugar alcohols or sweeteners can trigger bloating or digestive discomfort in sensitive people.',
  },
  {
    id: 'hidden-sodium-bp',
    group: 'sodium',
    label: 'Hidden sodium / BP triggers',
    keywords: [
      'monosodium glutamate',
      'msg',
      'ajinomoto',
      'sodium benzoate',
      'sodium bicarbonate',
      'baking soda',
      'sodium nitrite',
      'sodium nitrate',
      'sodium citrate',
      'disodium inosinate',
      'disodium guanylate',
      'disodium phosphate',
      'trisodium',
      'soy sauce',
      'brine',
      'black salt',
      'kala namak',
      'rock salt',
      'sendha namak',
      'sea salt',
      'iodized salt',
      'common salt',
      'tastemaker',
      'emulsifying salt',
    ],
    conditionMatchers: ['blood pressure', 'hypertension', 'bp', 'kidney', 'renal', 'heart'],
    goalMatchers: ['sodium', 'salt', 'heart'],
    alwaysFlag: false,
    defaultSeverity: 'caution',
    explanation:
      'Hidden sodium salts and flavour enhancers add to daily sodium load and may aggravate blood pressure, fluid retention, or kidney strain.',
  },
  {
    id: 'hidden-fats-cholesterol',
    group: 'fat',
    label: 'Trans / saturated fat triggers',
    keywords: [
      'partially hydrogenated',
      'hydrogenated vegetable oil',
      'vanaspati',
      'dalda',
      'shortening',
      'palm oil',
      'palmolein',
      'margarine',
      'interesterified',
      'butter fat',
      'butterfat',
      'anhydrous milk fat',
      'lard',
      'tallow',
    ],
    conditionMatchers: ['cholesterol', 'heart', 'blood pressure', 'fatty liver', 'lipid', 'triglyceride'],
    goalMatchers: ['heart', 'fat', 'weight', 'cholesterol'],
    alwaysFlag: false,
    defaultSeverity: 'caution',
    explanation:
      'Palm oil and hydrogenated fats are high in saturated or trans fats that can negatively affect cholesterol and heart health markers over time.',
  },
  {
    id: 'hidden-gluten',
    group: 'gluten',
    label: 'Hidden gluten sources',
    keywords: [
      'maida',
      'refined wheat',
      'wheat flour',
      'atta',
      'semolina',
      'suji',
      'sooji',
      'rava',
      'vermicelli',
      'seviyan',
      'barley',
      'malt extract',
      'malted barley',
      'rye',
      'spelt',
      'wheat starch',
      'compounded asafoetida',
      'soy sauce',
    ],
    conditionMatchers: ['celiac', 'gluten'],
    allergyMatchers: ['wheat', 'gluten'],
    dietMatchers: ['gluten-free'],
    alwaysFlag: false,
    defaultSeverity: 'avoid',
    explanation:
      'Contains disguised wheat, barley, or malt ingredients that may trigger gluten reactions.',
  },
  {
    id: 'hidden-dairy',
    group: 'dairy',
    label: 'Hidden dairy / lactose ingredients',
    keywords: [
      'milk solids',
      'skimmed milk powder',
      'whole milk powder',
      'whey',
      'casein',
      'caseinate',
      'lactose',
      'milk fat',
      'anhydrous milk fat',
      'butter',
      'ghee',
      'cream',
      'khoya',
      'mawa',
      'cheese',
      'paneer',
    ],
    conditionMatchers: ['lactose', 'dairy'],
    allergyMatchers: ['milk', 'dairy', 'lactose'],
    dietMatchers: ['vegan', 'dairy-free'],
    alwaysFlag: false,
    defaultSeverity: 'avoid',
    explanation:
      'Contains hidden milk-derived solids, whey, or lactose that can trigger dairy allergy or lactose intolerance.',
  },
  {
    id: 'hidden-digestive-reflux',
    group: 'digestive',
    label: 'Digestive / acidity / IBS triggers',
    keywords: [
      'inulin',
      'chicory root',
      'carrageenan',
      'polysorbate 80',
      'carbonated water',
      'phosphoric acid',
      'caffeine',
      'guarana',
      'citric acid',
      'acetic acid',
      'vinegar',
      'red chilli',
      'capsaicin',
    ],
    conditionMatchers: ['acid reflux', 'gerd', 'gastritis', 'ulcer', 'ibs', 'digestive', 'acidity'],
    goalMatchers: ['digestive', 'gut'],
    alwaysFlag: false,
    defaultSeverity: 'caution',
    explanation:
      'Carbonation, acids, caffeine, or fermentable additives can irritate sensitive stomachs or trigger reflux and bloating.',
  },
  {
    id: 'hidden-gout',
    group: 'gout',
    label: 'Uric acid / gout triggers',
    keywords: [
      'yeast extract',
      'high fructose corn syrup',
      'organ meat',
      'liver',
      'sardine',
      'anchovy',
      'red meat',
      'mutton',
      'beef',
      'pork',
      'beer',
    ],
    conditionMatchers: ['gout', 'uric acid'],
    alwaysFlag: false,
    defaultSeverity: 'caution',
    explanation:
      'High-purine or high-fructose ingredients may elevate uric acid and trigger flare-ups in gout-prone individuals.',
  },
  {
    id: 'hidden-thyroid-soy',
    group: 'thyroid',
    label: 'Soy ingredient note',
    keywords: ['soy lecithin', 'soya', 'soybean', 'soy protein', 'ins 322', 'e322'],
    conditionMatchers: ['thyroid', 'hypothyroid'],
    alwaysFlag: false,
    defaultSeverity: 'info',
    explanation:
      'Contains soy compounds; people taking thyroid medication are typically advised to space soy-heavy foods away from their dose.',
  },
];

function findMatchedTerms(haystack: string, keywords: string[]): string[] {
  const hits: string[] = [];
  for (const kw of keywords) {
    const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const re = new RegExp(`\\b${escaped}\\b`, 'i');
    if (re.test(haystack) && !hits.includes(kw)) {
      hits.push(kw);
    }
  }
  return hits;
}

function matchesProfile(rule: TriggerRule, profile: HealthProfile): boolean {
  const cond = profile.conditions.map((c) => c.toLowerCase());
  const goals = profile.goals.map((g) => g.toLowerCase());
  const allergies = profile.allergies.map((a) => a.toLowerCase());
  const prefs = profile.dietaryPreferences.map((d) => d.toLowerCase());

  if (rule.conditionMatchers.some((m) => cond.some((c) => c.includes(m)))) return true;
  if ((rule.goalMatchers ?? []).some((m) => goals.some((g) => g.includes(m)))) return true;
  if ((rule.allergyMatchers ?? []).some((m) => allergies.some((a) => a.includes(m)))) return true;
  if ((rule.dietMatchers ?? []).some((m) => prefs.some((d) => d.includes(m)))) return true;
  return false;
}

/**
 * Inspects product name, marketing claims, and ingredient list for disguised triggers
 * (e.g., sucrose, glucose syrup, maltodextrin behind "zero sugar" claims; MSG, disodium salts,
 * palm oil, hydrogenated fats, hidden gluten/dairy, reflux/gout triggers).
 */
export function detectHiddenTriggers(params: {
  productName: string;
  ingredientsText: string | null | undefined;
  profile: HealthProfile;
}): HiddenTriggerWarning[] {
  const { productName, ingredientsText, profile } = params;
  const ing = (ingredientsText ?? '').trim();
  if (!ing) return [];

  const claimSource = `${productName} ${ing}`;
  const claimsZeroSugar = ZERO_SUGAR_CLAIM_RE.test(claimSource);
  const claimsLowSodium = LOW_SODIUM_CLAIM_RE.test(claimSource);
  const claimsZeroFat = ZERO_FAT_CLAIM_RE.test(claimSource);

  const warnings: HiddenTriggerWarning[] = [];

  for (const rule of TRIGGER_RULES) {
    const matchedTerms = findMatchedTerms(ing, rule.keywords);
    if (matchedTerms.length === 0) continue;

    const relevantToProfile = matchesProfile(rule, profile);
    const claimMismatch =
      (rule.group === 'sugar' && claimsZeroSugar) ||
      (rule.group === 'sweetener' && claimsZeroSugar) ||
      (rule.group === 'sodium' && claimsLowSodium) ||
      (rule.group === 'fat' && claimsZeroFat);

    // Always flag claim mismatches, sugar spike chemicals, or anything matching the user's profile.
    if (!relevantToProfile && !claimMismatch && !rule.alwaysFlag) {
      continue;
    }

    const displayTerms = matchedTerms.slice(0, 4).join(', ');
    let title = `${rule.label}: ${displayTerms}`;
    let detail = rule.explanation;

    if (claimMismatch && rule.group === 'sugar') {
      title = `Watch out — "zero/no added sugar" claim but contains ${displayTerms}`;
      detail = `Despite the front claim, the ingredients list ${displayTerms}. ${rule.explanation}`;
    } else if (claimMismatch && rule.group === 'sweetener') {
      title = `"Zero sugar" product uses ${displayTerms}`;
      detail = `Uses sugar alternatives (${displayTerms}). ${rule.explanation}`;
    } else if (claimMismatch && rule.group === 'sodium') {
      title = `Hidden sodium despite label claim: ${displayTerms}`;
    } else if (claimMismatch && rule.group === 'fat') {
      title = `Hidden saturated/trans fat source: ${displayTerms}`;
    }

    const severity: HiddenTriggerWarning['severity'] =
      rule.defaultSeverity === 'avoid' && relevantToProfile
        ? 'avoid'
        : claimMismatch || relevantToProfile
          ? rule.defaultSeverity === 'info'
            ? 'info'
            : 'caution'
          : 'info';

    warnings.push({
      id: rule.id,
      group: rule.group,
      severity,
      title,
      detail,
      matchedTerms: matchedTerms.slice(0, 5),
      claimMismatch,
    });
  }

  // Sort: avoid -> claimMismatch -> caution -> info
  warnings.sort((a, b) => {
    const rank = (w: HiddenTriggerWarning) =>
      w.severity === 'avoid' ? 0 : w.claimMismatch ? 1 : w.severity === 'caution' ? 2 : 3;
    return rank(a) - rank(b);
  });

  return warnings;
}

/**
 * Summarizes the top hidden trigger in one crisp sentence suitable for TTS speech output.
 */
export function buildHiddenTriggerSpokenNote(
  warnings: HiddenTriggerWarning[],
  language: 'en' | 'ta',
): string | null {
  const topAvoid = warnings.find((w) => w.severity === 'avoid');
  const topClaim = warnings.find((w) => w.claimMismatch && w.id !== topAvoid?.id);
  const top =
    topAvoid ??
    topClaim ??
    warnings.find((w) => w.severity === 'caution');
  if (!top) return null;

  const formatSingle = (w: HiddenTriggerWarning): string => {
    const terms = w.matchedTerms.slice(0, 2).join(', ');
    if (language === 'ta') {
      if (w.group === 'sugar' && w.claimMismatch) {
        return `ஜாக்கிரதை! சுகர் ஃப்ரீ என்று இருந்தாலும், இதில் ${terms} உள்ளது — இது சுகரை அதிகரிக்கலாம்.`;
      }
      if (w.group === 'sugar') {
        return `கவனம், இதில் ${terms} உள்ளது — இது சுகரைத் தூண்டலாம்.`;
      }
      if (w.group === 'sweetener') {
        return `இதில் ${terms} இனிப்பூட்டி உள்ளது — அளவாக சாப்பிடவும்.`;
      }
      if (w.group === 'sodium') {
        return `கவனம், இதில் மறைமுக சோடியம் (${terms}) உள்ளது — பி.பி.-ஐ அதிகரிக்கலாம்.`;
      }
      if (w.group === 'fat') {
        return `இதில் ${terms} உள்ளது — கொலஸ்ட்ரால் மற்றும் இதயத்திற்கு கவனமாக இருக்கவும்.`;
      }
      if (w.group === 'gluten') {
        return `கவனம், இதில் மறைமுக குளூட்டன் (${terms}) உள்ளது.`;
      }
      if (w.group === 'dairy') {
        return `கவனம், இதில் மறைமுக பால் பொருட்கள் (${terms}) உள்ளன.`;
      }
      return `குறிப்பு: இதில் ${terms} உள்ளது.`;
    }

    if (w.group === 'sugar' && w.claimMismatch) {
      return `Watch out: even though it claims zero or no added sugar, it contains ${terms}, which may still spike sugar.`;
    }
    if (w.group === 'sugar') {
      return `Heads up: this may trigger sugar due to ${terms}.`;
    }
    if (w.group === 'sweetener') {
      return `Note: uses ${terms} as a sugar substitute — check portion size.`;
    }
    if (w.group === 'sodium') {
      return `Heads up: contains hidden sodium sources (${terms}), which may affect blood pressure.`;
    }
    if (w.group === 'fat') {
      return `Heads up: contains ${terms}, which can affect cholesterol and heart health.`;
    }
    if (w.group === 'gluten') {
      return `Warning: contains hidden gluten source ${terms}.`;
    }
    if (w.group === 'dairy') {
      return `Warning: contains hidden dairy ingredient ${terms}.`;
    }
    return `Note: contains ${terms}.`;
  };

  if (topAvoid && topClaim) {
    return `${formatSingle(topAvoid)} ${formatSingle(topClaim)}`;
  }
  return formatSingle(top);
}
