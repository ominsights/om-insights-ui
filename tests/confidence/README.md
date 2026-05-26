# Confidence Suites

These suites are deep, real-world integration checks for launch-critical product paths. They are not routine unit tests and they are not mocked browser tests.

## Operating Rule

Run confidence suites only when explicitly requested for a feature QA sweep, pre-launch gate, or release signoff. They create real local users, businesses, records, documents, Mongo rows, source ledger entries, and evidence artifacts, then clean up by run id.

Do not wire these suites into the default `npm test` path. The default test path should stay fast. Confidence suites are intentionally slower because they prove the real UI, Business Service, File Processing, Context Engine path through production code.

## Hard Boundaries

- No mocked API responses, no Playwright route interception, no stubbed CE or File Processing calls.
- UI actions hit the real Angular app.
- API verification hits the real Business Service.
- Sink verification reads the real local MongoDB collections.
- External provider checks remain real. If a suite allows a graceful provider-unavailable branch, it must say so through an explicit env flag.
- Production safety gates must fail closed unless `ALLOW_PROD_E2E=true` is set intentionally.

## Structure

```txt
tests/confidence/
  framework/                 # reusable harness primitives
  suites/
    legal-matter/            # matter-specific checkpoints, seeds, proofs
```

The framework owns only feature-neutral helpers: auth state setup, API client, Mongo connection, evidence collection, Playwright config factory, report generation, and production safety checks.

Each suite owns its own checkpoints, seeds, Mongo proof readers, cleanup rules, and suite config. Do not put matter-specific collection names, CNRs, billing plans, document phrases, or feature assertions into `framework/`.

## Current Suite

Run the Legal Matter confidence suite on request:

```bash
npm run test:legal:matter:real
```

Fast environment/auth gate:

```bash
npm run test:legal:matter:cp0-cp1
```

The suite writes evidence to `evidence/<run_id>/` and generates `CP_REPORT.md`.

## Adding The Next Suite

1. Create `tests/confidence/suites/<feature>/`.
2. Add `support/suite-config.ts` by binding `resolveBaseConfig()` to the feature.
3. Add suite-specific `support/api.ts`, `support/evidence.ts`, and `support/report.ts` wrappers.
4. Add `support/global-setup.ts` and `support/global-teardown.ts` with feature cleanup.
5. Put real-world test data under `seeds/`.
6. Put collection-specific proof readers under `proofs/`.
7. Put user-journey checkpoint specs under `checkpoints/`.
8. Add an npm script that is explicit to the feature.

If a helper needs a feature name to make sense, it belongs in the suite, not the framework.
