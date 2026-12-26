# What Am I eating.

A privacy-first food awareness web app that identifies packaged products, fresh produce, snacks, and meals, checks them against your personal health profile, family history, and recorded health readings, and reads guidance aloud in **English** or **Tamil**.

## Key Features

- **Live Food Scanner & Manual Lookup**: Scan with your webcam, upload a photo, or search by product name or barcode across an 8,100+ local nutrition catalog (IFCT 2017, INDB, Open Food Facts, and USDA FoodData Central) with live fallback.
- **Genetic Awareness**: List conditions that run in your family (e.g., Thyroid, Type 2 diabetes, High blood pressure, Heart disease, PCOS, Kidney stones, Gout, Celiac, Fatty liver, Lactose sensitivity, Migraine, Acid reflux/IBS, or custom entries) to view trigger foods to avoid, healthier swaps, and automatic scan alerts.
- **Expanded Health Profile & Vitals**: Optionally record HbA1c, fasting & post-meal blood sugar, blood pressure, total & LDL cholesterol, thyroid TSH, uric acid, weight, and height (auto BMI). Elevated readings automatically tighten sugar, sodium, cholesterol, thyroid, and uric acid alerts.
- **Hidden Ingredient & Label Claim Alerts**: Flags disguised sugars, sodium additives, trans fats, and misleading front-label claims (such as "zero added sugar" products containing sucrose or glucose syrup).
- **Rank 8+ Foods**: Compare a basket of groceries, fruits, or snacks sorted from best match to avoid.
- **Spoken Feedback (English & Tamil)**: Choose between calm **Professional** and playful **Funny** voice styles.

## Privacy

- All profile settings, allergies, family history, health readings, basket items, and scan history are stored **locally in your browser** (`localStorage`).
- No user accounts or server-side databases are required.
- Use **Profile → Clear profile & all data** at any time to wipe everything from your device.

## Getting Started

1. **Install dependencies**
   ```bash
   npm install
   ```

2. **Configure environment variables**
   Copy `.env.example` to `.env` and add your Gemini API key:
   ```bash
   cp .env.example .env
   ```
   Set `GEMINI_API_KEY` in `.env` (kept strictly server-side; never commit `.env`).

3. **Run in development**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`.

4. **Build & run for production**
   ```bash
   npm run build
   npm start
   ```

## Scripts

- `npm run dev` — Start Express + Vite dev server on port 3000
- `npm run lint` — Type-check with TypeScript (`tsc --noEmit`)
- `npm run build` — Build frontend bundle to `dist/`
- `npx tsx --test src/lib/*.test.ts src/data/*.test.ts src/vision/*.test.ts` — Run unit tests

## Disclaimer

For general nutritional awareness only. Not medical advice, genetic diagnosis, or a substitute for guidance from a qualified clinician or registered dietitian.
