# Contributing to What Am I Eating

Thank you for helping improve **What Am I Eating**! I'm not a professional developer—I built this openly because understanding what's in our food can help prevent and manage many everyday health issues. Contributions of every size (code, nutrition data, translations, bug reports, docs) are genuinely welcome.

## Ways You Can Help

- **Nutrition data:** Add missing everyday foods, regional dishes, or accurate nutrition entries.
- **Languages & voice:** Add support for additional regional languages alongside English and Tamil.
- **UI & mobile polish:** Improve camera scanning UX, accessibility, image loading, or layout on small screens.
- **Docs & deployment:** Make setup, self-hosting, or one-click deployment easier for non-developers.
- **Bug reports & ideas:** Open an issue describing what happened or what would make the app more useful.

## Local Setup

Requires **Node.js >= 20.19** (or Bun).

1. **Fork & clone** the repository:
   ```bash
   git clone https://github.com/<your-username>/What-Am-I-Eating.git
   cd What-Am-I-Eating
   ```

2. **Install dependencies:**
   ```bash
   bun install
   # or
   npm install
   ```

3. **Configure environment variables:**
   ```bash
   cp .env.example .env
   ```
   Add your `GEMINI_API_KEY` in `.env` (never commit `.env`). Optionally set `USDA_FDC_API_KEY` for higher USDA lookup limits.

4. **Run the app:**
   ```bash
   npm run dev
   ```
   Open `http://localhost:3000`. (Tip: append `?debug=1` to view the Diagnostics Lab.)

## Before Opening a Pull Request

Run type-checking and the unit test suite:

```bash
npm run lint
npm test
npm run build
```

Then:
- Keep changes focused and clear (small PRs are easiest to review).
- Never commit API keys, `.env` files, or personal health data.
- Preserve the privacy-first rule: user profiles, family history, and vitals stay strictly in browser `localStorage`.
- Write a short description of what changed and why.

## Questions?

Open a GitHub Issue—every question is welcome!

## License

By contributing, you agree that your contributions will be licensed under the [MIT License](LICENSE).
