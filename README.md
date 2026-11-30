# Statistica (working title)

A daily space-themed estimation game. Seven questions, 30 seconds each; the closer your guess, the farther your ship flies.

## Run locally

```bash
npm install
npm run dev
```

## Test and build

```bash
npm test
npm run build
```

## Question bank

Questions live in `src/content/raw/*.json`. Editorial decisions (cuts and rewordings) are in `src/content/editorial.json`.
After editing either, rebuild the bank and the frozen daily schedule:

```bash
npx vite-node scripts/build-bank.ts
```

Daily challenges roll over at midnight Pacific time. All question facts are unverified drafts until checked against their sources.

## Deploy

Pushing to `main` builds and deploys to GitHub Pages via `.github/workflows/deploy.yml`.

## Notices

Statistica is a free, independent, non-commercial game. It is not affiliated with, endorsed by, or connected to STATISTICA® software, TIBCO, Cloud Software Group, or any of their products; all trademarks belong to their respective owners. See also `THIRD_PARTY_NOTICES.md`.
