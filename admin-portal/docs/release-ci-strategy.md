# Release CI Strategy (Lean, Mobile-Ready)

## Goal

Keep CI focused on correctness and release safety, without adding heavy native infrastructure yet.

## Recommended minimum pipeline

1. **Install**
   - `npm ci`

2. **Production build verification**
   - `npm run build -- --configuration=production`
   - `npm run validate:prod-build`

3. **Type safety check**
   - `npm run typecheck`

4. **PWA metadata check**
   - `npm run validate:pwa-metadata`

5. **Responsive/mobile regression**
   - `npm run screenshots -- --mode=mock`
   - `npx playwright test -c tests/responsive/playwright.responsive.config.ts tests/responsive/mobile-interactions.spec.ts`
   - `npx playwright test -c tests/responsive/playwright.responsive.config.ts tests/responsive/screenshot.spec.ts`

6. **Artifact and report publishing**
   - Archive `dist/admin-portal/browser`
   - Archive screenshot/interactions output for regression comparison

7. **One-command release gate (non-blocking docs-only requirement)**
   - `npm run verify:release`

## Optional next stage (manual/low-cost)

- Add route-level smoke tests for admin/legal workspace screens.
- Add manifest and accessibility smoke checks to nightly schedule (not blocking on all PRs initially).
- Add bundle size thresholds if budget changes cause build warnings.

## App-store packaging phase (later)

### Android TWA track
- Add signing + internal test track job.
- Add package identity and asset-link checks.
- Add store metadata preflight job.

### Capacitor track
- Add commands in dedicated native-release job:
  - generate/sync native projects,
  - run native build,
  - archive IPA/APK/aab artifacts,
  - upload to TestFlight / internal testing track only.

## Guardrails

- No changes to:
  - APIs,
  - auth flow,
  - CE query orchestration,
  - Business Service contracts.
- Any new native dependencies must include a dedicated review gate before merge.

## Suggested commit gates

- All above checks green for `main` branch pre-release.
- Manual mobile/device QA pass recorded before store submission.
