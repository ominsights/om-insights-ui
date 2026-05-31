# UI Unit Tests

These tests are the Angular-native unit gate for OmInsights UI.

They protect product boundaries, not implementation trivia:

- the browser sends typed Ask AI intent only
- Business Service remains the source of truth
- localStorage is a scoped cache, never authority
- Shell stays vertical-neutral
- Legal presentation renders source-backed state without inventing legal meaning

Keep unit tests under `tests/unit/**`. Responsive Playwright tests stay under
`tests/responsive/**`. Real workflow and integration suites should be designed
deliberately before new live-dependency test folders are added.

Current folder ownership:

- `core/auth`: login, logout, token refresh, auth interceptor queueing
- `core/identity`: user/business scope keys and stale-write cancellation
- `core/query`: Ask AI request and response contracts
- `core/sessions`: Ask AI session cache, local fallback, and surface isolation
- `core/business-workspace`: Business Service workspace adapter behavior
- `core/domain-catalog`: backend-owned domain catalog behavior
- `core/record-scope`: generic record-scope API and workspace project provider
- `core/tools`: tool catalog, custom-tool state, and invalidation behavior
- `core/knowledge-base`: KB list cache and mutation invalidation behavior
- `core/subscription`: backend-owned plan, usage, and entitlement behavior
- `features/owner-chat`: Ask AI composer contracts plus visible Owner Chat session/race flows
- `shared/modals`: visible modal flows and races, starting with document chat
- `verticals/legal`: Legal API and source-backed presentation helpers

## Coverage Gate

The current coverage gate is intentionally scoped to the first product-boundary
pass plus the first visible modal-flow layer: Ask AI query/session code,
auth/interceptor behavior, identity-scoped caches, workspace adapters,
record-scope adapters, document-chat modal races, and legal API/presentation
helpers.

Current gate:

- Statements/lines: 70%
- Branches: 60%
- Functions: 65%

It does not yet include the large container/page components, including:

- `src/app/features/owner/owner-chat/owner-chat.component.ts`
- `src/app/features/owner/business-workspace/**`
- `src/app/shared/components/modals/document-upload-modal/document-upload-modal.component.ts`
- `src/app/verticals/legal/pages/legal-matter-detail/legal-matter-detail.component.ts`
- `src/app/verticals/legal/pages/legal-matter-list/legal-matter-list.component.ts`

`owner-chat.component.ts` now has focused visible-flow specs for session
switching, in-flight answer routing, scope clarification, terminal deletion,
and retry snapshot behavior. It remains outside coverage thresholds because the
container is large enough that adding it wholesale would make the number noisy
until either more component flows are covered or smaller UI primitives are
extracted.
