---
inclusion: auto
---

# OmInsights Admin Portal — UI Coding Patterns

> This document governs all UI code in the admin portal. Read before making any changes.
> Last updated: March 2026 | Angular 18 | TypeScript 5.5 | TailwindCSS 3.4

---

## 1. Component Architecture

### Standalone Components Only
Every component MUST be standalone. No NgModules.

```typescript
@Component({
  selector: 'app-my-component',
  standalone: true,
  imports: [RouterLink, FormsModule, MarkdownPipe],
  changeDetection: ChangeDetectionStrategy.OnPush,
  templateUrl: './my-component.component.html',
})
```

### Rules
- `standalone: true` on every component
- `ChangeDetectionStrategy.OnPush` on every component
- `selector` MUST start with `app-`
- Use `inject()` for all dependencies — never constructor injection
- File names: `kebab-case.component.ts`, `.component.html`, `.component.scss`
- Inline `template` is OK for components with ≤15 lines of markup
- Separate `.html` file for anything larger

### Dependency Injection
```typescript
// ✅ Correct
private readonly authService = inject(AuthService);

// ❌ Wrong — never use constructor injection
constructor(private authService: AuthService) {}
```

---

## 2. Template Syntax — New Control Flow

Use Angular 18's built-in block syntax. Legacy structural directives are banned.

```html
<!-- ✅ Correct -->
@if (isLoading()) {
  <app-spinner />
} @else {
  <div>Content</div>
}

@for (item of items(); track item.id) {
  <div>{{ item.name }}</div>
} @empty {
  <app-empty-state title="No items" />
}

@switch (status()) {
  @case ('active') { <span class="text-green-600">Active</span> }
  @case ('suspended') { <span class="text-red-600">Suspended</span> }
  @default { <span class="text-gray-500">Unknown</span> }
}

<!-- ❌ Banned -->
<div *ngIf="isLoading()">...</div>
<div *ngFor="let item of items()">...</div>
```

### Rules
- `@for` MUST include a `track` expression
- Do NOT import `CommonModule` — import specific pipes if needed (`DatePipe`, `AsyncPipe`, etc.)
- Use `@defer` for heavy components that aren't immediately visible

---

## 3. Signals & Reactive State

### Component State
```typescript
// Mutable state → signal()
readonly isLoading = signal(false);
readonly items = signal<Item[]>([]);

// Derived state → computed()
readonly itemCount = computed(() => this.items().length);
readonly hasItems = computed(() => this.items().length > 0);

// Inputs → input()
readonly title = input<string>('');
readonly data = input.required<Business>();

// Outputs → output()
readonly closed = output<void>();
readonly selected = output<Item>();

// View queries → viewChild() / viewChildren()
private readonly container = viewChild<ElementRef>('container');
```

### Rules
- Use `signal()` for all mutable component state
- Use `computed()` for all derived state
- Use `input()` / `input.required()` instead of `@Input()`
- Use `output()` instead of `@Output() + EventEmitter`
- Use `viewChild()` / `viewChildren()` instead of `@ViewChild` / `@ViewChildren`
- Exception: properties bound with `[(ngModel)]` stay as plain properties (signals don't work with two-way binding)
- When a backend response or session model already carries structured metadata (`toolsUsed`, `sources`, `tokenUsage`, `cache`, `requestId`, `traceId`, etc.), do not flatten it back to plain text in a local component model unless the product intentionally discards that data.


### State Management (Stores)
We use a manual signal store pattern — NOT @ngrx/signals.

```typescript
@Injectable({ providedIn: 'root' })
export class FeatureStore {
  private readonly _state = signal<FeatureState>(initialState);

  // Selectors
  readonly items = computed(() => this._state().items);
  readonly isLoading = computed(() => this._state().isLoading);

  // Updaters
  private updateState(partial: Partial<FeatureState>): void {
    this._state.update(state => ({ ...state, ...partial }));
  }

  // Actions (call service, update state)
  loadItems(): void {
    this.updateState({ isLoading: true });
    this.service.getItems().pipe(
      tap(items => this.updateState({ items, isLoading: false })),
      catchError(err => { this.updateState({ isLoading: false, error: err.message }); return of(null); })
    ).subscribe();
  }
}
```

---

## 4. Import Conventions

### Path Aliases (configured in tsconfig.json)
```typescript
import { AuthService } from '@core/services';
import { Business } from '@core/models';
import { BusinessStore } from '@core/store';
import { authGuard } from '@core/guards';
import { ButtonComponent } from '@shared/components';
import { MarkdownPipe } from '@shared/pipes';
import { HeaderComponent } from '@layout';
import { environment } from '@env';
```

### Rules
- ALWAYS use path aliases for cross-directory imports
- Use barrel exports (`index.ts`) — import from the directory, not the file
- Relative imports (`./`) only within the same directory
- Lazy-load `import()` in routes uses relative paths (required for code splitting)

---

## 5. Project Structure

```
src/app/
├── core/                          # Singleton services, models, guards
│   ├── config/app.config.ts       # Nav items, constants, regex patterns
│   ├── guards/                    # Route guards (functional)
│   ├── interceptors/              # HTTP interceptors (functional)
│   ├── models/                    # TypeScript interfaces & enums
│   ├── services/                  # Injectable services
│   ├── store/                     # Signal-based stores
│   └── utils/                     # Pure utility functions
├── features/                      # Feature modules (lazy-loaded)
│   ├── admin/                     # Admin portal (/admin/*)
│   │   └── admin.routes.ts
│   ├── auth/                      # Login, register
│   ├── owner/                     # Business owner portal (/my/*)
│   │   └── owner.routes.ts
│   ├── public/                    # Landing page
│   └── {feature}/                 # Each feature owns its routes
├── layout/                        # Shell components (header, sidebar, main-layout)
├── shared/
│   ├── components/
│   │   ├── ui/                    # Primitives: button, card, badge, spinner, empty-state, logo
│   │   ├── feedback/              # Toast, loading-bar, status-badge
│   │   ├── forms/                 # Input, select
│   │   ├── data-display/          # project-card, tool-catalog, query-interface
│   │   └── modals/                # document-chat-modal, document-upload-modal, tool-request-form
│   ├── pipes/                     # RelativeTimePipe, MarkdownPipe
│   └── styles/                    # SCSS partials (_tables, _avatars, _layout)
└── app.routes.ts                  # Top-level routes (lean, uses loadChildren)
```

### Adding a New Feature
1. Create `features/{feature-name}/` directory
2. Create `{feature-name}.routes.ts` with a `Routes` constant
3. Add `loadChildren` entry in `app.routes.ts`
4. Feature-specific components live inside the feature directory
5. Shared components go in `shared/components/{category}/`

### Business Workspace Pattern (Nested Layout with Sidebar)
The `/my/business` route uses a nested layout pattern:
- `BusinessWorkspaceComponent` provides a collapsible left sidebar + `<router-outlet>`
- Child views are lazy-loaded into the outlet via `business-workspace.routes.ts`
- Sidebar items are data-driven from the business domain (vertical-specific labels)
- New workspace sections are added by: creating a view component in `views/`, adding a route, adding a sidebar item

```
business-workspace/
├── business-workspace.component.ts    # Layout shell (sidebar + outlet)
├── business-workspace.routes.ts       # Child routes
└── views/
    ├── workspace-overview/            # Landing page (work-level data)
    ├── workspace-projects/            # Project management
    ├── workspace-documents/           # Flat document browser
    ├── workspace-tools/               # AI tool catalog
    ├── workspace-workflows/           # Workflow automation (coming soon)
    ├── workspace-tool-requests/       # Tool request submission
    └── workspace-knowledge/           # Knowledge base (vertical-specific)
```

### Adding a New Shared Component
Pick the right category:
- `ui/` — Generic UI primitives (buttons, cards, badges)
- `feedback/` — Status indicators, toasts, loading states
- `forms/` — Form controls (inputs, selects, date pickers)
- `data-display/` — Data presentation (tables, lists, cards with data)
- `modals/` — Overlays, dialogs, bottom sheets

---

## 6. Routing

### Feature-Scoped Routes
Each feature owns its routes in a dedicated file:

```typescript
// features/owner/owner.routes.ts
export const OWNER_ROUTES: Routes = [
  { path: '', redirectTo: 'dashboard', pathMatch: 'full' },
  { path: 'dashboard', loadComponent: () => import('./owner-dashboard/owner-dashboard.component').then(m => m.OwnerDashboardComponent) },
];
```

### Root Routes (app.routes.ts)
Only top-level entries with `loadChildren`:
```typescript
{ path: 'my', loadComponent: () => ..., canActivate: [authGuard, businessOwnerGuard],
  loadChildren: () => import('./features/owner/owner.routes').then(m => m.OWNER_ROUTES) },
```

### Rules
- Never add child routes directly to `app.routes.ts`
- Every route MUST have a `title` for accessibility
- Use `loadComponent` for lazy loading (not `component`)
- Guards are functional (`CanActivateFn`), not class-based

---

## 7. Styling

### Tailwind-First
Use Tailwind utility classes as the primary styling approach.

```html
<!-- ✅ Tailwind utilities -->
<div class="flex items-center gap-4 p-6 bg-white rounded-2xl shadow-sm">

<!-- ❌ Avoid custom SCSS for things Tailwind handles -->
```

### When to Use SCSS
- Complex animations not expressible in Tailwind
- Pseudo-element styling (::before, ::after)
- Host element styling (`:host`)
- Third-party component overrides

### Color System
Single source of truth: CSS custom properties in `styles.scss` `:root`, referenced by Tailwind config.

| Token | Usage | CSS Variable |
|-------|-------|-------------|
| Primary (Emerald) | CTAs, success, energy | `--color-primary-{50-900}` |
| Navy | Headers, trust, authority | `--color-navy-{50-900}` |
| Accent (Amber) | Highlights, warnings | `--color-accent-{400-600}` |

```html
<!-- Use Tailwind classes that reference CSS vars -->
<button class="bg-primary-500 hover:bg-primary-600 text-white">
<div class="bg-navy-900 text-white">
```

### Global Styles (styles.scss)
Contains ONLY:
- Tailwind directives
- Font imports
- CSS custom properties (`:root`)
- Base element styles (html, body)
- Scrollbar, focus, selection styles
- Animation keyframes
- Gradient utility classes
- SCSS partial imports

Component-specific styles (buttons, cards, badges, forms) live in their respective shared components.

---

## 8. Assets

### Directory Structure
```
src/assets/
├── images/          # PNG, JPG, WebP
├── icons/           # SVG icons
├── illustrations/   # SVG illustrations
└── logo.svg
```

### Rules
- All static assets go in `src/assets/` — never in `src/app/`
- Use the asset registry (`core/utils/illustrations.util.ts`) for illustration paths
- No inline SVG data URIs — use actual SVG files
- Reference assets via the registry, not hardcoded paths

---

## 9. Shared Pipes

Available pipes in `shared/pipes/`:

| Pipe | Usage | Example |
|------|-------|---------|
| `markdown` | Render markdown to HTML | `[innerHTML]="content \| markdown"` |
| `relativeTime` | Relative date strings | `{{ date \| relativeTime }}` → "2 hours ago" |

### Rules
- Import pipes individually — never import `CommonModule` for pipes
- Create new pipes in `shared/pipes/` with barrel export
- Pipes MUST be `standalone: true`

---

## 10. Environment Configuration

### Files
- `src/environments/environment.ts` — Development values
- `src/environments/environment.prod.ts` — Production values (swapped at build time)

### Usage
```typescript
import { environment } from '@env';

// Access values directly
const apiUrl = environment.apiUrl;
const isAnalyticsEnabled = environment.features.analytics;
```

### Rules
- Never use runtime hostname detection for environment switching
- All environment values resolved at build time via `fileReplacements`
- Feature flags live in the environment config

---

## 11. Adding a New Domain/Vertical

OmInsights scales across professional verticals (Legal, CA, Consulting, Healthcare). Here's how to add a new one:

1. Add the domain to `BUSINESS_DOMAINS` in `core/models/business.model.ts`
2. Add domain-specific tools via the MCP Server tool seeding
3. No UI code changes needed — the domain/subdomain dropdowns, tool catalog, and dashboard all render dynamically from the data model

```typescript
// core/models/business.model.ts — just add an entry
{
  id: 'healthcare',
  name: 'Healthcare',
  icon: '🏥',
  subdomains: [
    { id: 'general', name: 'General Practice' },
    { id: 'dental', name: 'Dental' },
  ]
}
```

The UI is domain-agnostic by design. Components read from `BUSINESS_DOMAINS` and render accordingly.

---

## 12. ControlValueAccessor Pattern (Form Components)

Shared form components (`InputComponent`, `SelectComponent`) implement `ControlValueAccessor` for Angular forms compatibility.

```typescript
@Component({
  providers: [
    { provide: NG_VALUE_ACCESSOR, useExisting: forwardRef(() => MyFormControl), multi: true },
  ],
})
export class MyFormControl implements ControlValueAccessor {
  readonly value = signal<string>('');
  private readonly _cvaDisabled = signal(false);
  readonly isDisabled = computed(() => this.inputDisabled() || this._cvaDisabled());

  writeValue(value: string): void { this.value.set(value || ''); }
  registerOnChange(fn: (value: string) => void): void { this.onChange = fn; }
  registerOnTouched(fn: () => void): void { this.onTouched = fn; }
  setDisabledState(isDisabled: boolean): void { this._cvaDisabled.set(isDisabled); }
}
```

Key: `setDisabledState` uses a separate `_cvaDisabled` signal (not the `input()` signal) because Angular's forms API calls this method imperatively.

---

## 13. Shared Utility Functions

Utility functions in `core/utils/` are pure functions with no side effects.

| Utility | File | Purpose |
|---------|------|---------|
| `getToolIcon(tool)` | `tool-icon.util.ts` | Maps tool icon names to emoji |
| `getIllustration(type)` | `illustrations.util.ts` | Returns asset path for SVG illustrations |
| `getAvatarColor(name)` | `avatar.util.ts` | Generates consistent avatar colors from names |

### Rules
- If a function is used by 2+ components, extract it to `core/utils/`
- Export through the barrel (`core/utils/index.ts`)
- Assign to a class property for template binding: `readonly getToolIcon = getToolIcon;`
- Never duplicate utility logic in component methods

---

## 14. Error Handling Patterns

### HTTP Errors
`ApiService` handles all HTTP errors centrally with structured `ApiError` responses. Don't add error handling in individual components — let the interceptor and service handle it.

### Auth Errors
`AuthInterceptor` handles 401s with automatic token refresh. If refresh fails, user is logged out.

### Component Errors
Use signals for error state:
```typescript
readonly error = signal<string | null>(null);

// In subscribe
catchError(err => {
  this.error.set(err.message);
  return of(null);
})
```

Display with:
```html
@if (error()) {
  <div class="p-4 bg-red-50 border border-red-200 rounded-xl text-red-700 text-sm">
    {{ error() }}
  </div>
}
```

---

## 15. Performance Guidelines

- `ChangeDetectionStrategy.OnPush` on every component (signals make this safe)
- `@defer` for below-the-fold heavy components
- `track` expression on every `@for` loop
- Lazy load all feature routes via `loadComponent` / `loadChildren`
- `PreloadAllModules` strategy is enabled for fast subsequent navigation
- Keep component SCSS under 4kB (production budget)
- Use `computed()` for derived state — avoids recalculation in templates

---

## 16. Timestamp Standardization

All timestamps across the platform follow one rule: **store UTC, display local**.

### Backend (Python)
```python
from datetime import datetime, timezone

# ✅ Correct — timezone-aware UTC
now = datetime.now(timezone.utc)

# ❌ Wrong — naive datetime, no timezone info
now = datetime.utcnow()  # NEVER use this
```

Pydantic serializes `datetime.now(timezone.utc)` as `"2026-03-29T20:27:31.123456+00:00"` which JavaScript parses correctly as UTC.

### Frontend (TypeScript)
```typescript
// Creating timestamps — new Date() is always UTC internally, this is fine
const timestamp = new Date();

// Parsing backend timestamps — use parseUtcTimestamp() from SessionService
// It handles both "2026-03-29T20:27:31Z" and "2026-03-29T20:27:31" (appends Z)

// Displaying — always use toLocaleTimeString/toLocaleDateString
// This converts UTC to the user's local timezone automatically
formatTime(date: Date): string {
  return new Date(date).toLocaleTimeString('en-US', {
    hour: 'numeric', minute: '2-digit', hour12: true
  });
}
```

### Rules
- Backend MUST use `datetime.now(timezone.utc)` — never `datetime.utcnow()`
- Backend timestamps are always serialized with timezone info (`+00:00` or `Z`)
- Frontend parses with `parseUtcTimestamp()` which handles naive timestamps as UTC fallback
- Frontend displays with `toLocaleTimeString()` / `toLocaleDateString()` for user's local timezone
- MongoDB stores all dates as UTC (ISODate is always UTC)
- Never format timestamps on the backend for display — that's the frontend's job

---

## 17. Checklist Before Submitting Changes

- [ ] Component uses `standalone: true` and `OnPush`
- [ ] Selector starts with `app-`
- [ ] Uses `inject()`, not constructor injection
- [ ] Uses `@if`/`@for`/`@switch`, not `*ngIf`/`*ngFor`
- [ ] Uses `input()`/`output()`, not `@Input()`/`@Output()`
- [ ] Imports use path aliases (`@core/`, `@shared/`, etc.)
- [ ] No `CommonModule` — specific pipes imported individually
- [ ] Styling uses Tailwind classes, SCSS only when necessary
- [ ] Colors use CSS custom properties or Tailwind tokens
- [ ] Assets in `src/assets/`, referenced via registry
- [ ] Feature routes in feature-scoped route file
- [ ] `ng build --configuration=production` passes with zero errors and zero budget warnings
- [ ] Timestamps use `datetime.now(timezone.utc)` on backend, never `datetime.utcnow()`
