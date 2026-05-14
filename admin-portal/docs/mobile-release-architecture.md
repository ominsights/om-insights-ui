# Mobile Release Architecture (Admin Portal UI)

## Decision target

This note decides how OmInsights should proceed from current web delivery to future store submissions without changing product logic.

**Current constraints**

- Keep Angular SPA as the product truth.
- No backend/API/auth/token/session or Context Engine behavior changes.
- Ship leanly and avoid introducing duplicated business logic in native layers.
- Support packaging paths: web, WebView, PWA, iOS, Android.

## Option matrix (today, repo-side feasibility)

### 1) PWA only

**What it is:** Web app with manifest, installability metadata, and app-like behavior in supported browsers.

**Pros**

- Fastest path to mobile usability improvements.
- Zero native build infra needed.
- Lowest operational risk.
- Easy to validate and iterate.

**Cons**

- No app-store distribution.
- Limited access to OS-native capabilities versus native wrappers.
- More dependency on browser vendors for install/update UX.

**Effort/Risk**

- Already mostly in place; remaining work is mainly metadata, manifest completeness, documentation, and QA discipline.

### 2) Android TWA (Trusted Web Activity)

**What it is:** Android shell wrapper around the web app via `manifest.json` + Digital Asset Links + Play Store packaging.

**Pros**

- Faster Android packaging than full native.
- Keeps Angular app as single web runtime.
- Minimal JS/native boundary.

**Cons**

- Android-only.
- Chrome/Play infrastructure requirements (asset links, domain verification).
- Less flexible for custom native features than Capacitor.

**Effort/Risk**

- Medium. Requires Android package identity and signing path; external Google Play requirements.

### 3) Capacitor iOS + Android

**What it is:** Thin native shell around Angular bundle with `capacitor.config`.

**Pros**

- One project model for both stores.
- Good long-term path toward camera/files/secure storage if needed.
- Better app-shell consistency than pure browser install.
- Keeps business logic 100% in Angular; only shell-specific surface integration.

**Cons**

- Requires adding native tooling + platform-specific build steps.
- Adds dependency/tooling overhead.
- Requires store signing + policy artifacts.

**Effort/Risk**

- Medium. Safer than full native; incremental and reversible.

### 4) Full native shell

**What it is:** Rewrite UI and platform layer in native SDKs.

**Pros**

- Maximum platform integration if required.

**Cons**

- Highest cost and risk.
- Duplicated UX logic and slow iteration.
- Highest chance of drift from web product behavior.

**Effort/Risk**

- High/long-term; not recommended as first packaging choice.

## Recommendation: **PWA-first + Capacitor-ready**

1. Keep Angular as the only product runtime for now.
2. Harden PWA and app-shell metadata + checks first.
3. Make `dist/admin-portal/browser` a stable packaging artifact.
4. Prepare Capacitor config plan and generation commands in docs (no native lock-in yet).
5. Add store artifact templates and release checklist.
6. When packaging cadence requires, generate Capacitor shell on demand and keep Angular unchanged.

## Distribution playbook (lean sequence)

- Phase A: PWA hardening + installability evidence.
- Phase B: App-store package docs + legal/privacy readiness closure + screenshot plan.
- Phase C: Optional first native shell path:
  - Android TWA for earliest store reach if minimal native needs.
  - Or Capacitor for iOS + Android consistency.
- Phase D: Promote to store submissions with legal and asset gates.

## Why this is the lowest-risk path

- No data/business logic split.
- No duplicate auth/session stack.
- No prompt/query contract changes.
- Reversible if a later phase requires native-only capabilities.

## App artifact contract to preserve

- API contract: unchanged.
- Auth/session contracts: unchanged.
- Context Engine behavior: unchanged.
- Business logic: unchanged.

## Current-readiness evidence

- Angular SPA responsive coverage and mobile interaction checks are already in repo via Playwright suites.
- Safe-area-aware shell CSS is already partially implemented in core layouts and modals.
- This phase focuses on closing packaging, metadata, validation, and submission-readiness gaps, not on functional surface changes.
