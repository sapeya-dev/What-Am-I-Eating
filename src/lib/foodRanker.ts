import { INDIAN_FOOD_DATABASE, toIndianLookupItem } from '../data/indianFoods';
import {
  AppLanguage,
  HealthProfile,
  LookupResultItem,
  VoiceTone,
} from '../types/health';
import {
  detectHeavyMeatOrNonVeg,
  evaluateFoodAgainstProfile,
  localizeProductNameForTamil,
} from './nutritionEvaluator';
import { deriveSensitivityFromVitals } from './vitalsGuidance';

export type RankTier = 'eat_first' | 'moderate' | 'limit' | 'avoid';

export interface RankedFoodItem {
  item: LookupResultItem;
  rank: number;
  score: number; // 0 to 100
  tier: RankTier;
  tierLabel: string;
  reasons: string[];
  hasAllergenConflict: boolean;
  hasDietConflict: boolean;
}

export interface SampleBasket {
  id: string;
  label: string;
  description: string;
  itemIds: string[];
}

export const SAMPLE_BASKETS: SampleBasket[] = [
  {
    id: 'south-indian-8',
    label: 'South Indian (8)',
    description: 'Idli, ragi dosa, sundal, sambar, curd rice, biryani, murukku & mysore pak',
    itemIds: [
      'south-idli',
      'south-ragi-dosa',
      'snack-sundal',
      'south-sambar',
      'south-curd-rice',
      'south-hyderabadi-biryani',
      'snack-murukku',
      'sweet-mysore-pak',
    ],
  },
  {
    id: 'fruits-snacks-8',
    label: 'Fruits & Snacks (8)',
    description: 'Guava, apple, jamun, dates, mango, makhana, banana chips & rasgulla',
    itemIds: [
      'fruit-guava',
      'fruit-apple',
      'fruit-jamun',
      'fruit-dates',
      'fruit-mango',
      'snack-makhana',
      'snack-banana-chips',
      'east-rasgulla',
    ],
  },
  {
    id: 'groceries-8',
    label: 'Groceries (8)',
    description: 'Ragi flour, foxtail millet, moong dal, almonds, white rice, peanuts, jaggery & ghee',
    itemIds: [
      'groc-ragi-flour',
      'groc-foxtail-millet',
      'groc-moong-dal',
      'groc-almonds',
      'groc-white-rice',
      'groc-peanuts-raw',
      'groc-jaggery',
      'groc-ghee',
    ],
  },
];

export function getSampleBasketItems(basketId: string): LookupResultItem[] {
  const basket = SAMPLE_BASKETS.find((b) => b.id === basketId);
  if (!basket) return [];
  const byId = new Map(INDIAN_FOOD_DATABASE.map((entry) => [entry.id, entry]));
  return basket.itemIds
    .map((id) => byId.get(id))
    .filter((entry): entry is NonNullable<typeof entry> => Boolean(entry))
    .map((entry) => ({
      ...toIndianLookupItem(entry),
      barcode: entry.id,
    }));
}

export function getRankTierLabel(tier: RankTier): string {
  switch (tier) {
    case 'eat_first':
      return 'Eat first';
    case 'moderate':
      return 'Moderate';
    case 'limit':
      return 'Limit';
    case 'avoid':
      return 'Avoid';
  }
}

function clampScore(value: number): number {
  return Math.max(0, Math.min(100, Math.round(value)));
}

/**
 * Ranks a basket of groceries, fruits, or cooked foods from best choice to worst
 * against the user's health profile using transparent nutrition scoring (0-100).
 */
export function rankFoodsForProfile(
  items: LookupResultItem[],
  profile: HealthProfile,
): RankedFoodItem[] {
  const lowerConditions = profile.conditions.map((c) => c.toLowerCase());
  const lowerGoals = profile.goals.map((g) => g.toLowerCase());
  const lowerPrefs = profile.dietaryPreferences.map((p) => p.toLowerCase());
  const lowerFamily = (profile.familyHistory ?? []).map((f) => f.toLowerCase());
  const vitalsFlags = deriveSensitivityFromVitals(profile.vitals);

  const caresAboutSodium =
    lowerConditions.some((c) => c.includes('blood pressure') || c.includes('kidney') || c.includes('heart')) ||
    lowerFamily.some((c) => c.includes('blood pressure') || c.includes('hypertension') || c.includes('kidney') || c.includes('heart')) ||
    lowerGoals.some((g) => g.includes('sodium')) ||
    lowerPrefs.some((p) => p.includes('low sodium')) ||
    vitalsFlags.elevatedBp;
  const caresAboutSugar =
    lowerConditions.some((c) => c.includes('diabetes')) ||
    lowerFamily.some((c) => c.includes('diabetes') || c.includes('pcos') || c.includes('fatty liver')) ||
    lowerGoals.some((g) => g.includes('sugar')) ||
    lowerPrefs.some((p) => p.includes('low sugar')) ||
    vitalsFlags.elevatedSugar;
  const caresAboutSatFat =
    lowerConditions.some((c) => c.includes('cholesterol') || c.includes('heart')) ||
    lowerFamily.some((c) => c.includes('cholesterol') || c.includes('heart')) ||
    vitalsFlags.elevatedCholesterol;

  const scored = items.map((item) => {
    const evalRecord = evaluateFoodAgainstProfile({
      id: `rank-${item.barcode || item.productName}`,
      createdAt: '',
      inputMode: 'lookup',
      profile,
      product: {
        productName: item.productName,
        brand: item.brand,
        category: item.category,
        barcode: item.barcode || null,
        confidence: 1,
        confidenceLabel: 'High',
        ingredientsText: item.ingredientsText,
        detectedAllergens: item.allergens,
        nutritionLabelVisible: false,
      },
      nutrition: item.nutrition,
      provenance: item.hasCompleteMacros
        ? {
            source: 'verified_database',
            label: 'Verified database',
            databaseName: item.sourceName ?? 'Reference database',
            barcode: item.barcode || null,
            sourceUrl: item.sourceUrl,
            note: '',
          }
        : {
            source: 'unavailable',
            label: 'Nutrition unavailable',
            databaseName: item.sourceName ?? null,
            barcode: item.barcode || null,
            sourceUrl: item.sourceUrl,
            note: '',
          },
    });

    const hasAllergenConflict = evalRecord.findings.some((f) => f.category === 'allergen');
    const hasDietConflict = evalRecord.findings.some((f) => f.category === 'diet');
    const isHeavyMeat = detectHeavyMeatOrNonVeg(item.productName, item.ingredientsText);
    const n = item.nutrition;
    const isPer100g = n.basis === 'per_100g';

    let score = 72;
    const reasons: string[] = [];

    if (hasAllergenConflict) {
      score -= 60;
      reasons.push('Allergy alert');
    }
    if (hasDietConflict) {
      score -= 55;
      reasons.push('Diet conflict');
    }

    if (n.sodiumMg !== null) {
      const highSodium = isPer100g ? 500 : 400;
      if (n.sodiumMg >= highSodium) {
        score -= caresAboutSodium ? 32 : 20;
        reasons.push(caresAboutSodium ? 'High sodium (BP focus)' : 'High sodium');
      } else if (n.sodiumMg <= 140) {
        score += 8;
        reasons.push('Low sodium');
      }
    }

    if (n.sugarsG !== null) {
      const highSugar = isPer100g ? 15 : 12;
      if (n.sugarsG >= highSugar) {
        score -= caresAboutSugar ? 30 : 18;
        reasons.push(caresAboutSugar ? 'High sugar (glucose focus)' : 'High sugar');
      } else if (n.sugarsG <= 5) {
        score += 8;
        reasons.push('Low sugar');
      }
    }

    if (n.saturatedFatG !== null) {
      const highSat = isPer100g ? 5 : 4;
      if (n.saturatedFatG >= highSat) {
        score -= caresAboutSatFat ? 25 : 15;
        reasons.push('High sat fat');
      } else if (n.saturatedFatG <= 1.5) {
        score += 4;
      }
    }

    if (isHeavyMeat && (caresAboutSodium || caresAboutSatFat)) {
      score -= 15;
      reasons.push('Heavy meat (BP/heart focus)');
    }

    if (n.fiberG !== null && n.fiberG >= (isPer100g ? 4.5 : 3.5)) {
      score += 10;
      reasons.push('High fiber');
    }

    if (n.proteinG !== null && n.proteinG >= (isPer100g ? 10 : 8)) {
      score += 8;
      reasons.push('Good protein');
    }

    const catLower = (item.category ?? '').toLowerCase();
    if (catLower.includes('fruit') && (n.sugarsG ?? 0) < 16) {
      score += 6;
      reasons.push('Whole fruit');
    }

    if (!item.hasCompleteMacros) {
      score -= 8;
      reasons.push('Limited data');
    }

    const finalScore = clampScore(score);
    let tier: RankTier;
    if (hasAllergenConflict || hasDietConflict || finalScore < 35) {
      tier = 'avoid';
    } else if (finalScore < 58) {
      tier = 'limit';
    } else if (finalScore < 78) {
      tier = 'moderate';
    } else {
      tier = 'eat_first';
    }

    return {
      item,
      rank: 0,
      score: finalScore,
      tier,
      tierLabel: getRankTierLabel(tier),
      reasons: reasons.slice(0, 3),
      hasAllergenConflict,
      hasDietConflict,
    };
  });

  scored.sort((a, b) => {
    if (a.hasAllergenConflict !== b.hasAllergenConflict) return a.hasAllergenConflict ? 1 : -1;
    if (a.hasDietConflict !== b.hasDietConflict) return a.hasDietConflict ? 1 : -1;
    if (b.score !== a.score) return b.score - a.score;
    return a.item.productName.localeCompare(b.item.productName);
  });

  return scored.map((entry, idx) => ({ ...entry, rank: idx + 1 }));
}

export function buildRankingSpokenSummary(
  ranked: RankedFoodItem[],
  profile: HealthProfile,
  language: AppLanguage,
  voiceTone: VoiceTone,
): string {
  if (ranked.length === 0) {
    return language === 'ta'
      ? 'ஒப்பிட உணவுப் பொருட்களை முதலில் சேர்க்கவும்.'
      : 'Add foods to your basket first to get a ranked recommendation.';
  }

  const rawName = profile.name.trim();
  const displayName =
    rawName && rawName.toLowerCase() !== 'guest'
      ? rawName
      : language === 'ta'
        ? 'நண்பா'
        : 'friend';

  const topPicks = ranked.filter((r) => r.tier === 'eat_first' || r.tier === 'moderate').slice(0, 3);
  const lastPick = ranked[ranked.length - 1];
  const cautionCount = ranked.filter((r) => r.tier === 'limit' || r.tier === 'avoid').length;

  const formatName = (name: string) =>
    language === 'ta' ? localizeProductNameForTamil(name) : name;

  const topNames = topPicks.map((r) => formatName(r.item.productName)).join(', ');
  const lastName = formatName(lastPick.item.productName);

  if (language === 'ta') {
    if (voiceTone === 'funny') {
      if (topPicks.length > 0 && cautionCount > 0) {
        return `${displayName}, உங்க ${ranked.length} ஐட்டத்துல முதல்ல சாப்பிட வேண்டிய சூப்பர் ஸ்டார்ஸ்: ${topNames}. ஆனா அந்த ${lastName} கொஞ்சம் டேஞ்சர் பார்ட்டி, அதை லாஸ்ட்ல வைங்க இல்லனா ஸ்கிப் பண்ணுங்க!`;
      }
      if (cautionCount === 0) {
        return `சபாஷ் ${displayName}! உங்க ${ranked.length} ஐட்டமும் நல்ல சாய்ஸ் தான். முதல்ல ${topNames} சாப்பிடுங்க!`;
      }
      return `ஐயோ ${displayName}! உங்க ${ranked.length} ஐட்டத்துல பலதும் ரிஸ்கியா இருக்கு. குறிப்பா ${lastName} நமக்கு வேணாம்!`;
    }

    if (topPicks.length > 0 && cautionCount > 0) {
      return `உங்கள் ${ranked.length} உணவுப் பொருட்களில் முதலில் சாப்பிட சிறந்தவை: ${topNames}. ${lastName} போன்ற பொருட்களைக் குறைவாக அல்லது தவிர்க்க பரிந்துரைக்கப்படுகிறது.`;
    }
    return `உங்கள் ${ranked.length} உணவுப் பொருட்களில் முன்னுரிமை தர வேண்டியவை: ${topNames || lastName}.`;
  }

  // English
  if (voiceTone === 'funny') {
    if (topPicks.length > 0 && cautionCount > 0) {
      return `Alright ${displayName}, out of your ${ranked.length} items, grab the MVPs first: ${topNames}. As for ${lastName} at the bottom — give it a friendly wave goodbye today!`;
    }
    if (cautionCount === 0) {
      return `Look at you, ${displayName}! All ${ranked.length} items look pretty solid. Lead with ${topNames} and enjoy!`;
    }
    return `Whoa ${displayName}, most of these ${ranked.length} picks look risky for your profile. Especially keep your distance from ${lastName}!`;
  }

  if (topPicks.length > 0 && cautionCount > 0) {
    return `Out of ${ranked.length} items, eat these first: ${topNames}. Limit or skip ${lastName}, which ranked lowest for your profile.`;
  }
  return `Out of ${ranked.length} items, top recommendations for your profile are: ${topNames || lastName}.`;
}
