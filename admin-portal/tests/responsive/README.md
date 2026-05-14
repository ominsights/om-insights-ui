# Responsive UI Harness

This harness verifies responsive behavior before and after the responsive hardening migration.
For the full product-to-implementation documentation pack, see `ominsights-docs/om-insights-admin-portal-ui/mobile-readiness/responsive/responsive-ui-hardening-source-of-truth.md`.

## Modes

- `mock` (default): starts the Angular dev server, writes synthetic auth storage states, and intercepts API calls with static fixtures.
- `live`: runs against a local backend using credentials from environment variables.
- `deployed`: runs against `PLAYWRIGHT_BASE_URL` or `DEPLOY_URL` using credentials from environment variables.

## Commands

```bash
npm run responsive:auth -- --mode=mock
npm run screenshots -- --mode=mock --set=baseline
npm run screenshots -- --mode=mock --set=current
npm run smoke:deployed -- --mode=deployed
npm run perf:bundle
npm run perf:lighthouse
npm run validate:prod-build
```

Focused interaction checks for mobile/tablet drawer regressions:

```bash
RESPONSIVE_MODE=mock PLAYWRIGHT_BASE_URL=http://127.0.0.1:4200 ./node_modules/.bin/playwright test -c tests/responsive/playwright.responsive.config.ts tests/responsive/mobile-interactions.spec.ts
```

Storage state files are generated under `tests/responsive/.auth/` and must never be committed.
Mock fixtures are synthetic and domain-agnostic; they intentionally contain long names, dense lists, empty data states, and long AI content.
