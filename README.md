# OmInsights UI

Angular 21 thin-client product UI for OmInsights owner and admin workflows. The UI calls the Business Service API only; auth truth, business rules, document lifecycle, billing, and AI orchestration stay in backend services.

For local development, use the workspace-root `start_all.sh` which sources `../../.env.local`. The repo-level `../.env.example` is a reference template for standalone/CI use.

## Prerequisites

- Node.js 20 or newer
- npm
- Business Service running at `http://localhost:8005` for local API calls

## Install

```bash
npm install
```

## Run Locally

```bash
npm start
```

The dev server runs at `http://localhost:4200`.

## Test

```bash
npm test
```

## Verify

```bash
npm run build -- --configuration=production
npm run typecheck
npm run validate:pwa-metadata
npm run validate:prod-build
npm run verify:release
```

## Environment

API URLs are configured in `src/environments/`. The root `.env.example` is a human-readable setup reference only; Angular does not load it at runtime.

## Runtime Map

| Dependency | Port | Purpose |
|---|---:|---|
| Business Service | 8005 | Browser-facing API for auth, business state, documents, billing, and query proxy |
| Context Engine | 8000 | Reached through Business Service only |
| MCP Server | 8001 | Reached through Context Engine/Business Service paths only |
| File Processing | - | Triggered by Business Service, never called directly from UI |

The UI does not import `ominsights-shared`; Python services install that package from CodeArtifact.
