import { GuidanceFinding, NutritionFacts } from '../types/health';

export interface GeneticAvoidItem {
  food: string;
  reason: string;
  keywords: string[];
  swap: string;
}

export interface GeneticConditionGuide {
  id: string;
  name: string;
  shortLabel: string;
  summary: string;
  matchTerms: string[];
  avoidFoods: GeneticAvoidItem[];
  helpfulFoods: string[];
  smartTip: string;
  /** Macro threshold warnings relevant when scanning foods for this family condition. */
  macroWatch?: {
    highSugar?: boolean;
    highSodium?: boolean;
    highSatFat?: boolean;
    highCarbs?: boolean;
  };
}

export const GENETIC_CONDITION_GUIDES: GeneticConditionGuide[] = [
  {
    id: 'thyroid',
    name: 'Thyroid (Hypo / Hyperthyroid)',
    shortLabel: 'Thyroid',
    summary:
      'Family history of thyroid imbalance makes iodine balance, raw goitrogens, soy timing, and blood sugar stability worth watching.',
    matchTerms: ['thyroid', 'hypothyroid', 'hyperthyroid', 'hashimoto', 'goiter', 'graves'],
    avoidFoods: [
      {
        food: 'Raw cruciferous vegetables (cabbage, cauliflower, broccoli, kale, turnip)',
        reason: 'Raw goitrogens in large amounts can interfere with iodine uptake by the thyroid.',
        keywords: ['raw cabbage', 'cabbage', 'cauliflower', 'broccoli', 'kale', 'turnip', 'brussels sprout', 'radish', 'bok choy'],
        swap: 'Cook, steam, or roast them thoroughly — heat greatly lowers goitrogen compounds.',
      },
      {
        food: 'Heavy soy products (soy milk, tofu, soya chunks, isolated soy protein)',
        reason: 'Soy isoflavones can interfere with thyroid hormone absorption when eaten heavily or near medication.',
        keywords: ['soy', 'soya', 'tofu', 'edamame', 'tempeh', 'soy milk', 'soy protein', 'ins 322', 'e322', 'lecithin'],
        swap: 'Keep soy moderate and leave a 4-hour gap from any thyroid medication.',
      },
      {
        food: 'Excess kelp, seaweed, or high-iodine snacks/supplements',
        reason: 'Unusually large iodine spikes can aggravate both underactive and overactive thyroid conditions.',
        keywords: ['kelp', 'seaweed', 'nori', 'wakame', 'iodine supplement', 'spirulina'],
        swap: 'Stick to regular culinary iodized salt in moderation rather than concentrated kelp.',
      },
      {
        food: 'Refined flour (maida), pastries, & sugary beverages',
        reason: 'Blood sugar spikes and ultra-processed fats worsen fatigue and inflammation linked with thyroid issues.',
        keywords: ['maida', 'refined wheat', 'pastry', 'donut', 'soft drink', 'cola', 'energy drink', 'corn syrup', 'glucose syrup'],
        swap: 'Choose whole grains (oats, millets, ragi) paired with protein and fiber.',
      },
      {
        food: 'Excess coffee or calcium/iron-fortified drinks right after waking',
        reason: 'Caffeine and minerals can bind thyroid medication if taken too close together.',
        keywords: ['espresso', 'instant coffee', 'cold coffee', 'caffeine'],
        swap: 'Wait 30–60 minutes after morning medication before coffee or fortified milk.',
      },
    ],
    helpfulFoods: ['Cooked leafy greens', 'Eggs', 'Fish or pumpkin seeds (zinc & selenium)', 'Whole grains & oats', 'Brazil nuts (1–2/day)'],
    smartTip: 'Cooking cruciferous vegetables and spacing soy/coffee away from medication are simple everyday wins.',
  },
  {
    id: 'diabetes',
    name: 'Type 2 Diabetes / Insulin Resistance',
    shortLabel: 'Type 2 diabetes',
    summary:
      'Strong family history increases sensitivity to refined sugars, hidden syrups, and fast-digesting white starches.',
    matchTerms: ['diabetes', 'sugar', 'prediabetes', 'insulin', 'diabetic', 'glucose'],
    avoidFoods: [
      {
        food: 'Sugary drinks, packaged fruit juices & energy drinks',
        reason: 'Liquid sugar causes rapid blood-glucose spikes with almost no fiber buffer.',
        keywords: ['cola', 'soda', 'soft drink', 'fruit juice', 'energy drink', 'sweetened tea', 'milkshake', 'squashes', 'sharbat'],
        swap: 'Infused water, plain buttermilk (chaas), or unsweetened green tea.',
      },
      {
        food: 'Sweets, chocolates, pastries & desserts with hidden syrups',
        reason: 'Sucrose, glucose syrup, liquid glucose, and maltodextrin spike glucose quickly.',
        keywords: ['sucrose', 'glucose syrup', 'liquid glucose', 'high fructose', 'hfcs', 'maltodextrin', 'dextrose', 'candy', 'mithai', 'gulab jamun', 'jalebi', 'mysore pak', 'halwa', 'cake', 'cookie', 'dark chocolate', 'milk chocolate'],
        swap: 'Small portions of whole berries, guava, roasted chana, or plain Greek yogurt.',
      },
      {
        food: 'Refined white carbs (maida, white bread, parotta, instant noodles)',
        reason: 'Stripped of bran and fiber, they digest almost like sugar.',
        keywords: ['maida', 'white bread', 'parotta', 'naan', 'instant noodles', 'maggi', 'pasta', 'puff', 'rusk', 'biscuit'],
        swap: 'Whole-wheat roti, ragi/millet dosa, rolled oats, or dal-vegetable bowls.',
      },
      {
        food: 'Deep-fried packaged snacks & palm-oil crisps',
        reason: 'Refined starch plus saturated/trans fats worsen insulin resistance over time.',
        keywords: ['chips', 'crisps', 'kurkure', 'bhujia', 'namkeen', 'mixture', 'murukku', 'samosa', 'pakora', 'vada', 'palm oil', 'vanaspati'],
        swap: 'Roasted makhana, unsalted nuts, sprouts, or boiled sundal.',
      },
    ],
    helpfulFoods: ['Non-starchy vegetables', 'Dal, rajma & legumes', 'Whole oats & millets', 'Guava & berries', 'Unsalted nuts & seeds'],
    smartTip: 'Pair carbohydrates with protein, fiber, or healthy fats to smooth post-meal glucose rises.',
    macroWatch: { highSugar: true, highCarbs: true },
  },
  {
    id: 'bp',
    name: 'High Blood Pressure (Hypertension)',
    shortLabel: 'High blood pressure',
    summary:
      'Family predisposition to hypertension calls for keeping hidden sodium salts, pickled foods, and processed meats low.',
    matchTerms: ['blood pressure', 'hypertension', 'bp', 'high bp'],
    avoidFoods: [
      {
        food: 'Pickles, papads, chutneys & salted mixes',
        reason: 'Concentrated brine and added salt can deliver over half a day’s sodium in small servings.',
        keywords: ['pickle', 'achaar', 'papad', 'appalam', 'brine', 'salted', 'bhujia', 'namkeen', 'mixture', 'sev', 'chakli'],
        swap: 'Fresh lemon, mint-coriander chutney with light salt, or roasted unsalted seeds.',
      },
      {
        food: 'Instant noodles, soup mixes & MSG tastemakers',
        reason: 'Disodium salts, MSG, and seasoning sachets sharply elevate sodium intake.',
        keywords: ['instant noodles', 'maggi', 'tastemaker', 'msg', 'monosodium glutamate', 'ajinomoto', 'soup mix', 'soy sauce', 'disodium'],
        swap: 'Homemade vegetable khichdi, oats upma, or fresh herb-and-spice broths.',
      },
      {
        food: 'Processed & cured meats (sausages, bacon, salami, heavy red meat curries)',
        reason: 'Curing salts, nitrites, and saturated fats strain blood pressure and arteries.',
        keywords: ['bacon', 'sausage', 'salami', 'pepperoni', 'ham', 'mutton', 'beef', 'pork', 'kebab', 'shawarma', 'keema'],
        swap: 'Grilled fish, skinless poultry, paneer/tofu in moderation, or lentil dishes.',
      },
      {
        food: 'High-sodium fast foods & bottled sauces (ketchup, soy sauce, dips)',
        reason: 'Multiple spoonfuls quietly stack up sodium throughout the day.',
        keywords: ['soy sauce', 'pizza', 'burger', 'french fries', 'cheese sauce', 'canned soup', 'baking soda', 'sodium benzoate'],
        swap: 'Tomato-garlic homemade salsa, vinegar-herb dressing, or plain curd.',
      },
    ],
    helpfulFoods: ['Bananas & coconut water (potassium)', 'Leafy greens & beetroot', 'Oats & barley', 'Unsalted almonds & walnuts', 'Low-fat curd / buttermilk'],
    smartTip: 'Check sodium on labels (aim under 140 mg per serving for low-sodium everyday staples).',
    macroWatch: { highSodium: true, highSatFat: true },
  },
  {
    id: 'heart',
    name: 'Heart Disease / High Cholesterol',
    shortLabel: 'Heart disease / Cholesterol',
    summary:
      'Family history of heart disease or high LDL highlights limiting trans fats, palm oil, fried foods, and excess saturated fat.',
    matchTerms: ['heart', 'cholesterol', 'cardiac', 'coronary', 'lipid', 'triglyceride', 'stroke'],
    avoidFoods: [
      {
        food: 'Trans fats, vanaspati, margarine & hydrogenated oils',
        reason: 'Trans fats raise LDL ("bad") cholesterol and lower protective HDL cholesterol.',
        keywords: ['vanaspati', 'dalda', 'hydrogenated', 'partially hydrogenated', 'margarine', 'shortening', 'bakery biscuit', 'puff'],
        swap: 'Cold-pressed olive, mustard, groundnut, or canola oil in measured amounts.',
      },
      {
        food: 'Palm-oil packaged snacks, cookies & fried street foods',
        reason: 'High saturated fat content pushes LDL levels higher when eaten frequently.',
        keywords: ['palm oil', 'palmolein', 'chips', 'crisps', 'samosa', 'vada', 'pakora', 'puri', 'bhatura', 'cookie', 'biscuit'],
        swap: 'Baked or air-popped makhana, roasted chana, and fresh fruit.',
      },
      {
        food: 'Fatty red meat & organ meats',
        reason: 'Rich in saturated fat and dietary cholesterol that contribute to arterial buildup.',
        keywords: ['mutton', 'beef', 'lamb', 'pork', 'liver', 'organ meat', 'nihari', 'paya', 'sausage', 'bacon'],
        swap: 'Omega-3-rich fish, beans, lentils, and plant proteins.',
      },
      {
        food: 'Heavy cream, butter, full-fat cheese & ghee-laden sweets',
        reason: 'Dense saturated fat plus added sugar elevates both LDL and triglycerides.',
        keywords: ['heavy cream', 'butter fat', 'butterfat', 'malai', 'mysore pak', 'laddu', 'halwa', 'cheese spread', 'ice cream'],
        swap: 'Low-fat yogurt, homemade fruit-nut energy bites, or small dark-cocoa squares.',
      },
    ],
    helpfulFoods: ['Oats & soluble fiber', 'Flaxseed, chia & walnuts', 'Lentils & beans', 'Fatty fish (salmon/sardine)', 'Fresh vegetables & apples'],
    smartTip: 'Prioritize foods high in soluble fiber and unsaturated fats over fried or palm-oil snacks.',
    macroWatch: { highSatFat: true, highSodium: true },
  },
  {
    id: 'pcos',
    name: 'PCOS / Hormonal Sensitivity',
    shortLabel: 'PCOS / Hormonal',
    summary:
      'Hereditary PCOS or hormonal imbalance often responds to reducing insulin-spiking foods and ultra-processed snacks.',
    matchTerms: ['pcos', 'pcod', 'hormonal', 'hormone'],
    avoidFoods: [
      {
        food: 'Sugary drinks, bubble tea, milkshakes & packaged juices',
        reason: 'Quick sugar spikes drive higher insulin, which can worsen hormonal imbalance.',
        keywords: ['soda', 'cola', 'milkshake', 'juice', 'syrup', 'sugar', 'sweetened', 'energy drink', 'chocolate milk'],
        swap: 'Spearmint/cinnamon herbal tea, lemon water, or plain buttermilk.',
      },
      {
        food: 'Refined carbohydrates (white bread, maida, noodles, sugary cereals)',
        reason: 'Rapid digestion increases insulin swings and cravings.',
        keywords: ['maida', 'white bread', 'instant noodles', 'corn flakes', 'pastry', 'cake', 'cookie', 'parotta'],
        swap: 'High-protein dal chilla, oats, millet upma, or eggs with vegetables.',
      },
      {
        food: 'Deep-fried & ultra-processed fast food',
        reason: 'Inflammatory oils and refined carbs add metabolic stress.',
        keywords: ['fried', 'burger', 'pizza', 'chips', 'palm oil', 'vanaspati', 'nuggets', 'samosa'],
        swap: 'Grilled/roasted protein bowls with colorful fiber-rich veggies.',
      },
    ],
    helpfulFoods: ['Whole legumes & sprouts', 'Chia & flax seeds', 'Leafy greens', 'Eggs / lean protein', 'Low-GI fruits (apple, guava, pear, berries)'],
    smartTip: 'Build meals around protein + fiber first, then moderate complex carbs.',
    macroWatch: { highSugar: true, highCarbs: true },
  },
  {
    id: 'kidney',
    name: 'Kidney Disease / Kidney Stones',
    shortLabel: 'Kidney / Stones',
    summary:
      'Family history of kidney strain or stones benefits from steady hydration and limiting excess sodium, dark colas, and processed additives.',
    matchTerms: ['kidney', 'renal', 'stone', 'ckd', 'nephro'],
    avoidFoods: [
      {
        food: 'High-sodium packaged foods, pickles & instant soups',
        reason: 'Excess salt forces kidneys to work harder and increases calcium loss in urine.',
        keywords: ['pickle', 'papad', 'instant noodles', 'canned soup', 'brine', 'soy sauce', 'namkeen', 'salted'],
        swap: 'Fresh home-cooked meals seasoned with herbs, cumin, garlic, and lemon.',
      },
      {
        food: 'Dark colas & phosphate-additive beverages',
        reason: 'Phosphoric acid and added phosphates increase kidney stone and mineral stress.',
        keywords: ['cola', 'pepsi', 'coke', 'phosphoric acid', 'soda', 'soft drink', 'energy drink'],
        swap: 'Plain water or fresh citrus-infused water (citrate helps protect against stones).',
      },
      {
        food: 'Heavy processed meats & very salty cured snacks',
        reason: 'High sodium plus concentrated animal protein raises kidney filtration load.',
        keywords: ['sausage', 'bacon', 'salami', 'ham', 'hot dog', 'cured meat', 'beef', 'mutton'],
        swap: 'Balanced portions of lentils, vegetables, and fresh home-cooked proteins.',
      },
    ],
    helpfulFoods: ['Plenty of water', 'Fresh lemon/lime water', 'Cucumber, gourd & low-sodium veggies', 'Apples & pears', 'Whole grains'],
    smartTip: 'Always confirm personal potassium/phosphorus targets with a doctor if kidney function is reduced.',
    macroWatch: { highSodium: true },
  },
  {
    id: 'gout',
    name: 'Gout / High Uric Acid',
    shortLabel: 'Gout / Uric acid',
    summary:
      'Family history of gout signals limiting high-purine meats/seafood, beer, and high-fructose sweetened drinks.',
    matchTerms: ['gout', 'uric acid', 'purine'],
    avoidFoods: [
      {
        food: 'Organ meats & red meats (liver, mutton, beef, pork)',
        reason: 'Very high purine load breaks down directly into uric acid.',
        keywords: ['liver', 'kidney', 'organ meat', 'mutton', 'beef', 'pork', 'lamb', 'keema', 'paya'],
        swap: 'Low-fat dairy (curd/milk), eggs, tofu, and vegetables.',
      },
      {
        food: 'High-purine fish & shellfish (sardines, anchovies, prawns, crab)',
        reason: 'Concentrated purines can trigger sudden joint flare-ups.',
        keywords: ['sardine', 'anchovy', 'mackerel', 'shrimp', 'prawn', 'crab', 'lobster', 'shellfish'],
        swap: 'Moderate eggs, dairy, and plant proteins paired with Vitamin-C fruits.',
      },
      {
        food: 'High-fructose corn syrup, sugary sodas & beer',
        reason: 'Fructose and brewer’s yeast stimulate uric acid production and block clearance.',
        keywords: ['beer', 'alcohol', 'high fructose', 'hfcs', 'corn syrup', 'cola', 'soda', 'yeast extract', 'marmite'],
        swap: 'Water, unsweetened lime juice, or cherry/citrus-rich snacks.',
      },
    ],
    helpfulFoods: ['Cherries & vitamin-C fruits', 'Low-fat curd & buttermilk', 'Plenty of water', 'Oats & whole vegetables', 'Eggs'],
    smartTip: 'Staying consistently hydrated helps clear uric acid naturally.',
    macroWatch: { highSugar: true },
  },
  {
    id: 'celiac',
    name: 'Celiac / Gluten Sensitivity',
    shortLabel: 'Celiac / Gluten',
    summary:
      'Family history of gluten sensitivity makes wheat, barley, rye, and hidden malt or hing fillers important to avoid.',
    matchTerms: ['celiac', 'coeliac', 'gluten'],
    avoidFoods: [
      {
        food: 'Wheat-based foods (maida, atta, suji/rava, bread, pasta, noodles)',
        reason: 'Gluten proteins trigger autoimmune gut inflammation in sensitive people.',
        keywords: ['wheat', 'maida', 'atta', 'semolina', 'suji', 'sooji', 'rava', 'bread', 'roti', 'chapati', 'naan', 'parotta', 'noodles', 'pasta', 'vermicelli', 'biscuit', 'cookie'],
        swap: 'Certified gluten-free rice, ragi, jowar, bajra, besan, or certified GF oats.',
      },
      {
        food: 'Barley, rye, malt extract & regular soy sauce',
        reason: 'Common hidden gluten sources inside packaged snacks, malted drinks, and sauces.',
        keywords: ['barley', 'rye', 'malt', 'horlicks', 'bournvita', 'soy sauce', 'spelt', 'compounded asafoetida'],
        swap: 'Tamari (gluten-free soy sauce) and naturally gluten-free spices.',
      },
    ],
    helpfulFoods: ['Rice & millets (ragi, jowar, bajra)', 'Dal, chana & besan', 'Fresh fruits & veggies', 'Eggs & fish', 'Nuts & seeds'],
    smartTip: 'Watch for "may contain wheat" advisories and wheat fillers in spice blends like hing.',
  },
  {
    id: 'fatty_liver',
    name: 'Fatty Liver (NAFLD)',
    shortLabel: 'Fatty liver',
    summary:
      'Family history of fatty liver is closely tied to fructose-heavy drinks, refined carbs, deep-fried foods, and alcohol.',
    matchTerms: ['fatty liver', 'liver', 'nafld', 'masld'],
    avoidFoods: [
      {
        food: 'Sugary drinks, packaged juices & high-fructose corn syrup',
        reason: 'Excess fructose is converted rapidly into liver fat.',
        keywords: ['hfcs', 'high fructose', 'corn syrup', 'glucose syrup', 'fruit juice', 'soda', 'cola', 'soft drink', 'energy drink', 'sweetened'],
        swap: 'Water, black coffee (unsweetened), green tea, or whole fruit in moderation.',
      },
      {
        food: 'Alcohol & alcoholic beverages',
        reason: 'Directly taxes liver cells and accelerates fat buildup and inflammation.',
        keywords: ['alcohol', 'beer', 'wine', 'whisky', 'rum', 'vodka', 'gin'],
        swap: 'Sparkling water with lime, mint, or cucumber.',
      },
      {
        food: 'Deep-fried snacks, vanaspati & refined bakery sweets',
        reason: 'Combination of refined flour and saturated/trans fats drives liver fat storage.',
        keywords: ['samosa', 'vada', 'pakora', 'chips', 'crisps', 'vanaspati', 'palm oil', 'cake', 'pastry', 'donut', 'parotta'],
        swap: 'Home-cooked dals, vegetables, nuts, and whole-grain meals.',
      },
    ],
    helpfulFoods: ['Leafy greens & broccoli', 'Walnuts & flaxseed', 'Lentils & legumes', 'Unsweetened coffee/green tea', 'Oats'],
    smartTip: 'Cutting sugary drinks first typically delivers the fastest benefit for liver wellness.',
    macroWatch: { highSugar: true, highSatFat: true },
  },
  {
    id: 'lactose',
    name: 'Lactose Intolerance / Dairy Sensitivity',
    shortLabel: 'Lactose / Dairy',
    summary:
      'Hereditary lactose intolerance causes bloating or discomfort from milk sugars and hidden dairy powders.',
    matchTerms: ['lactose', 'dairy', 'milk intolerance'],
    avoidFoods: [
      {
        food: 'Regular milk, condensed milk, khoya/mawa & ice cream',
        reason: 'High lactose content can cause bloating, gas, or stomach cramps.',
        keywords: ['milk', 'lactose', 'khoya', 'mawa', 'condensed milk', 'milkshake', 'ice cream', 'kulfi', 'payasam', 'kheer'],
        swap: 'Lactose-free milk, soy/almond/oat milk, or small portions of well-fermented curd.',
      },
      {
        food: 'Hidden milk solids, whey powder & creamers in snacks',
        reason: 'Many biscuits, chocolates, and crisps add milk solids for flavor and texture.',
        keywords: ['milk solids', 'whey', 'milk powder', 'casein', 'cheese', 'cream'],
        swap: 'Check ingredient panels for milk solids or whey powder before snacking.',
      },
    ],
    helpfulFoods: ['Lactose-free dairy', 'Fortified plant milks', 'Ragi (calcium-rich)', 'Almonds & sesame', 'Leafy greens'],
    smartTip: 'Fermented foods like plain curd/yogurt are sometimes easier to tolerate than liquid milk.',
  },
  {
    id: 'migraine',
    name: 'Migraine / Headache Sensitivity',
    shortLabel: 'Migraine',
    summary:
      'Family history of migraines often shares food triggers such as MSG, nitrites, aged cheese, aspartame, and excess caffeine.',
    matchTerms: ['migraine', 'headache'],
    avoidFoods: [
      {
        food: 'MSG / flavor enhancers & instant seasoning mixes',
        reason: 'Commonly reported trigger for headaches in sensitive individuals.',
        keywords: ['msg', 'monosodium glutamate', 'ajinomoto', 'tastemaker', 'yeast extract', 'disodium inosinate'],
        swap: 'Fresh herbs, ginger, garlic, and simple home spice blends.',
      },
      {
        food: 'Artificial sweeteners (especially aspartame)',
        reason: 'Found in "diet" sodas and sugar-free gums; can trigger headaches.',
        keywords: ['aspartame', 'acesulfame', 'saccharin', 'sucralose', 'diet soda'],
        swap: 'Plain water, tender coconut water, or naturally flavored herbal drinks.',
      },
      {
        food: 'Aged cheeses, cured meats (nitrites) & excess alcohol/caffeine',
        reason: 'Tyramine, nitrites, and sudden caffeine shifts are classic migraine triggers.',
        keywords: ['aged cheese', 'parmesan', 'cheddar', 'salami', 'pepperoni', 'bacon', 'sausage', 'red wine', 'energy drink'],
        swap: 'Fresh paneer/curd, fresh home-cooked meals, and steady hydration.',
      },
    ],
    helpfulFoods: ['Consistent water intake', 'Magnesium-rich oats, pumpkin seeds & spinach', 'Ginger tea', 'Regular meal timing'],
    smartTip: 'Keeping a steady meal schedule and staying hydrated reduces trigger sensitivity too.',
  },
  {
    id: 'reflux',
    name: 'Acid Reflux / GERD / IBS',
    shortLabel: 'Acid reflux / IBS',
    summary:
      'Family sensitivity to acidity or IBS calls for caution around carbonated drinks, greasy fried meals, heavy chilli, and sugar alcohols.',
    matchTerms: ['acid reflux', 'reflux', 'gerd', 'ibs', 'gastritis', 'ulcer', 'acidity', 'digestive', 'gut'],
    avoidFoods: [
      {
        food: 'Carbonated drinks, energy drinks & excess caffeine',
        reason: 'Gas pressure and acidity relax the stomach valve and trigger heartburn.',
        keywords: ['soda', 'cola', 'carbonated', 'soft drink', 'energy drink', 'phosphoric acid', 'espresso', 'instant coffee'],
        swap: 'Warm ginger/fennel water, plain buttermilk, or chamomile tea.',
      },
      {
        food: 'Deep-fried greasy snacks & very spicy chilli dishes',
        reason: 'Slow stomach emptying and capsaicin irritate sensitive digestive linings.',
        keywords: ['fried', 'samosa', 'vada', 'chips', 'kurkure', 'chilli', 'spicy', 'pickle', 'achaar', 'vinegar'],
        swap: 'Steamed idli, curd rice, banana, oats, and mildly spiced home food.',
      },
      {
        food: 'Sugar alcohols & fermentable fiber additives (sorbitol, maltitol, inulin)',
        reason: 'Frequently cause gas, bloating, or cramps in IBS-prone individuals.',
        keywords: ['sorbitol', 'mannitol', 'maltitol', 'xylitol', 'inulin', 'chicory root', 'carrageenan'],
        swap: 'Whole foods with simple ingredient lists.',
      },
    ],
    helpfulFoods: ['Steamed idli & curd rice', 'Ripe banana & papaya', 'Oats & cooked veggies', 'Fennel (saunf) & ginger', 'Plain buttermilk'],
    smartTip: 'Smaller, calmer meals earlier in the evening help reduce nighttime reflux.',
  },
];

/**
 * Resolves a list of user-selected family history strings (including free-text custom entries)
 * into matching curated genetic guidance entries plus any unmatched custom entries.
 */
export function resolveFamilyConditionGuides(familyHistory: string[]): {
  matched: GeneticConditionGuide[];
  customEntries: string[];
} {
  const matched: GeneticConditionGuide[] = [];
  const seenIds = new Set<string>();
  const customEntries: string[] = [];

  for (const raw of familyHistory) {
    const clean = raw.trim();
    if (!clean) continue;
    const lower = clean.toLowerCase();
    const guide = GENETIC_CONDITION_GUIDES.find(
      (g) =>
        g.shortLabel.toLowerCase() === lower ||
        g.name.toLowerCase() === lower ||
        g.id === lower ||
        g.matchTerms.some((term) => lower.includes(term)),
    );
    if (guide) {
      if (!seenIds.has(guide.id)) {
        seenIds.add(guide.id);
        matched.push(guide);
      }
    } else if (!customEntries.some((c) => c.toLowerCase() === lower)) {
      customEntries.push(clean);
    }
  }

  return { matched, customEntries };
}

/**
 * Checks a scanned or looked-up food product against the user's family history
 * to flag inherited-risk food triggers gently and clearly.
 */
export function evaluateGeneticTriggers(params: {
  productName: string;
  ingredientsText?: string | null;
  nutrition: NutritionFacts;
  familyHistory?: string[];
  existingConditions?: string[];
}): {
  findings: GuidanceFinding[];
  spokenNotesEn: string[];
  spokenNotesTa: string[];
} {
  const {
    productName,
    ingredientsText,
    nutrition,
    familyHistory = [],
    existingConditions = [],
  } = params;

  if (familyHistory.length === 0) {
    return { findings: [], spokenNotesEn: [], spokenNotesTa: [] };
  }

  const haystack = `${productName} ${ingredientsText ?? ''}`.toLowerCase();
  const { matched } = resolveFamilyConditionGuides(familyHistory);
  const existingLower = existingConditions.map((c) => c.toLowerCase());
  const findings: GuidanceFinding[] = [];
  const spokenNotesEn: string[] = [];
  const spokenNotesTa: string[] = [];

  for (const guide of matched) {
    const matchedReasons: string[] = [];
    const matchedFoods: string[] = [];

    for (const avoid of guide.avoidFoods) {
      for (const kw of avoid.keywords) {
        const escaped = kw.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
        const re = new RegExp(`\\b${escaped}s?\\b`, 'i');
        if (re.test(haystack)) {
          if (!matchedFoods.includes(kw)) matchedFoods.push(kw);
          if (!matchedReasons.includes(avoid.reason)) matchedReasons.push(avoid.reason);
          break;
        }
      }
    }

    // Macro-based check if not already covered by an existing personal condition
    const alreadyHasPersonal = guide.matchTerms.some((t) =>
      existingLower.some((ec) => ec.includes(t)),
    );
    const isPer100g = nutrition.basis === 'per_100g';
    if (!alreadyHasPersonal && guide.macroWatch) {
      if (
        guide.macroWatch.highSugar &&
        nutrition.sugarsG !== null &&
        nutrition.sugarsG >= (isPer100g ? 15 : 12)
      ) {
        matchedFoods.push(`${nutrition.sugarsG.toFixed(1)}g sugar`);
        matchedReasons.push('Elevated sugar may be worth limiting given your family history.');
      }
      if (
        guide.macroWatch.highSodium &&
        nutrition.sodiumMg !== null &&
        nutrition.sodiumMg >= (isPer100g ? 500 : 400)
      ) {
        matchedFoods.push(`${Math.round(nutrition.sodiumMg)}mg sodium`);
        matchedReasons.push('Higher sodium may raise risk given your family history.');
      }
      if (
        guide.macroWatch.highSatFat &&
        nutrition.saturatedFatG !== null &&
        nutrition.saturatedFatG >= (isPer100g ? 5 : 4)
      ) {
        matchedFoods.push(`${nutrition.saturatedFatG.toFixed(1)}g sat. fat`);
        matchedReasons.push('Higher saturated fat may be worth moderating given your family history.');
      }
    }

    if (matchedFoods.length > 0) {
      const termsLabel = matchedFoods.slice(0, 3).join(', ');
      findings.push({
        id: `genetic-${guide.id}`,
        category: 'genetic',
        severity: 'caution',
        title: `Genetic awareness (${guide.shortLabel}): ${termsLabel}`,
        detail: `Because you listed "${guide.shortLabel}" in your family history, consider limiting this item. ${matchedReasons[0] ?? guide.summary}`,
      });
      spokenNotesEn.push(
        `Family history note for ${guide.shortLabel}: contains ${termsLabel}, which is best limited.`,
      );
      spokenNotesTa.push(
        `குடும்ப வரலாறு (${guide.shortLabel}) குறிப்பு: இதில் ${termsLabel} உள்ளது, இதைத் தவிர்ப்பது நல்லது.`,
      );
    }
  }

  return { findings, spokenNotesEn, spokenNotesTa };
}
