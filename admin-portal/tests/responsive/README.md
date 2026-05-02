# Responsive UI Harness

This harness verifies responsive behavior before and after the responsive hardening migration.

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

Storage state files are generated under `tests/responsive/.auth/` and must never be committed.
Mock fixtures are synthetic and domain-agnostic; they intentionally contain long names, dense lists, empty data states, and long AI content.

