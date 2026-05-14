# Capacitor / TWA Readiness Plan

## Current repo state

- Angular build output path for packaging: `dist/admin-portal/browser`.
- Capacitor dependencies are **not installed yet**.
- `capacitor.config.ts` now exists at repo root and is packaging-only.
- Native projects (`/android`, `/ios`) are not generated yet.

This keeps the repo packaging-ready while still avoiding native-toolchain lock-in.

## Packaging strategy

1. Keep PWA as release baseline.
2. Keep Angular as the single source of truth.
3. Add native shells only when you are ready for signing and store uploads.
4. Prefer Capacitor for iOS + Android parity; use TWA when Android-only speed is the priority.

## Capacitor config now in repo

- File: `capacitor.config.ts`
- Values:
  - `appId`: `com.ominsights.app`
  - `appName`: `OmInsights`
  - `webDir`: `dist/admin-portal/browser`

## Optional enablement commands (run later)

1. Install Capacitor packages:
   - `npm i @capacitor/core`
   - `npm i -D @capacitor/cli`
2. Build web bundle:
   - `npm run build -- --configuration=production`
3. Generate native projects:
   - `npx cap add android`
   - `npx cap add ios`
4. Sync web assets:
   - `npx cap sync`
5. Open native IDE projects:
   - `npx cap open android`
   - `npx cap open ios`

## Android TWA option (alternative path)

Use TWA instead of Capacitor when:
- Android-only rollout is needed quickly.
- You want browser-managed rendering with minimal native shell.

Prerequisites outside repo:
- Verified production domain over HTTPS.
- Digital Asset Links hosted and verified.
- Play Console app + signing setup.

## What is intentionally deferred

- Native plugin adoption (`camera`, `preferences`, etc.).
- Committing generated native projects before release branch planning.
- Any backend/API/auth/query/business-logic modifications.
