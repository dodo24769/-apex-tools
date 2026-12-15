# APEX Tools (ApexRx)

Offline veterinary calculators and ward tracker for exotic, zoo and wildlife patients, built with Expo SDK 57, React Native, TypeScript and expo-router.

This is the open part of ApexRx. **The drug formulary (dose tables) is not included**: it is drawn from copyrighted reference books and stays private. Without it the Formulary and Emergency tabs open empty, and everything else works.

## What's included

- **Calculators** (`src/utils/calculators/`): dose by weight, draw-up volumes from stocked strengths, dilutions, CRIs, fluids, dextrose, blood volume and transfusion, allometric scaling, unit conversion. Pure functions with Node tests.
- **Dose safety rules** (`formularyDose.ts`): feed-basis doses, combination protocols, per-dose and cumulative caps, rate units, and a list of known published dose misprints with corrections.
- **Ward tracker** (`src/features/ward/`): patients, treatment schedules and reminders, stored on the device.
- **Normal values** (`src/data/normals.ts`): heart rate, respiratory rate and temperature by species group, with sources in `docs/normal-values-sources.md`.
- **Formulary pipeline** (`scripts/import-formulary.mjs` and the repair scripts): the code that turns an extracted formulary into the app's data, without any data.

## Run

```bash
npm install
npx expo start
```

## Checks

```bash
npm run typecheck
npm test
```

Tests marked `data:` skip until a formulary has been imported.

## Using your own formulary

```bash
node scripts/import-formulary.mjs path/to/your/formulary/data
```

This writes `src/data/formulary/`. The `taxa/` folder and the `scripts/formulary-*.json` reports are git-ignored, but `agents.json`, `emergency.json` and `loaders.ts` are tracked placeholders: don't commit them after an import if your data isn't yours to share.

## Before release

- `src/services/auth/devLocalAdapter.ts` is development-only and throws in release builds. Connect a real auth backend.
- Clinical content needs review by a veterinarian before use on patients. Calculator output is a check, not a prescription.

## Licence

MIT, see `LICENSE`. The formulary data, if you import your own, is not covered by this licence.
