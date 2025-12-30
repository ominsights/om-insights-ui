# OmInsights Admin Portal

Enterprise-grade Angular admin portal for managing AI-powered WhatsApp assistants for SMBs.

## 🏗️ Architecture

```
admin-portal/
├── src/
│   ├── app/
│   │   ├── core/                    # Core module (singleton services)
│   │   │   ├── config/              # App configuration
│   │   │   ├── models/              # TypeScript interfaces & types
│   │   │   ├── services/            # API & utility services
│   │   │   └── store/               # Signal-based state management
│   │   │
│   │   ├── shared/                  # Shared module (reusable components)
│   │   │   └── components/          # UI components (Button, Input, Card, etc.)
│   │   │
│   │   ├── layout/                  # Layout components
│   │   │   ├── sidebar/             # Navigation sidebar
│   │   │   ├── header/              # Top header bar
│   │   │   └── main-layout/         # Main app shell
│   │   │
│   │   ├── features/                # Feature modules (lazy-loaded)
│   │   │   ├── dashboard/           # Dashboard page
│   │   │   ├── registration/        # Business registration wizard
│   │   │   ├── businesses/          # Business list & detail
│   │   │   ├── tools/               # Tool configuration
│   │   │   ├── analytics/           # Analytics dashboard
│   │   │   └── settings/            # Settings page
│   │   │
│   │   ├── app.routes.ts            # Application routes
│   │   ├── app.config.ts            # App providers
│   │   └── app.component.ts         # Root component
│   │
│   ├── environments/                # Environment configs
│   └── styles.scss                  # Global styles (Tailwind)
│
├── tailwind.config.js               # Tailwind configuration
└── package.json
```

## 🚀 Quick Start

```bash
# Install dependencies
npm install

# Start development server
npm start

# Build for production
npm run build
```

## 🎨 Tech Stack

- **Angular 18** - Latest standalone components
- **Tailwind CSS** - Utility-first styling
- **Angular Signals** - Reactive state management
- **Lucide Icons** - Beautiful icon library
- **TypeScript** - Type-safe development

## 📦 Key Features

### State Management (Signal-based)
```typescript
// Using the BusinessStore
const store = inject(BusinessStore);

// Read state (reactive)
const businesses = store.businesses();
const isLoading = store.isLoading();

// Actions
store.loadBusinesses({ page: 1 });
store.register({ business_name: 'My Cafe', ... });
```

### Reusable Components
```html
<!-- Button variants -->
<app-button variant="primary" iconLeft="plus">Add</app-button>
<app-button variant="secondary" [loading]="true">Loading</app-button>

<!-- Form inputs -->
<app-input label="Name" placeholder="Enter name" [error]="error"></app-input>
<app-select label="City" [options]="cities"></app-select>

<!-- Status badge -->
<app-status-badge [status]="business.status"></app-status-badge>
```

### API Service
```typescript
// Type-safe API calls
const api = inject(ApiService);

api.get<Business>('/business/123').subscribe(business => ...);
api.post<Response>('/business/register', data).subscribe(...);
```

## 🔧 Configuration

### Environment Variables
Edit `src/app/core/config/environment.ts`:

```typescript
export const environment = {
  production: false,
  apiBaseUrl: 'http://localhost:8001/v1',
  appName: 'OmInsights Admin',
};
```

### API Endpoints
The portal connects to the Business Service API:

| Endpoint | Method | Description |
|----------|--------|-------------|
| `/business/register` | POST | Register new business |
| `/business/verify-otp` | POST | Verify WhatsApp OTP |
| `/business/{id}` | GET | Get business profile |
| `/business/{id}` | PUT | Update business |
| `/business/{id}/status` | POST | Change status |
| `/business/{id}/tools` | GET/POST | Tool configuration |

## 📱 Pages

1. **Dashboard** - Overview stats, recent businesses, quick actions
2. **Registration** - Multi-step wizard (Form → OTP → Success)
3. **Business List** - Filterable, paginated business table
4. **Business Detail** - Full profile view with status management
5. **Tools** - AI tool configuration (coming soon)
6. **Analytics** - Platform metrics (coming soon)
7. **Settings** - Account settings (coming soon)

## 🎯 Design Principles

1. **Standalone Components** - No NgModules, tree-shakeable
2. **Signal-based State** - Reactive, fine-grained updates
3. **Smart/Dumb Pattern** - Container vs presentational components
4. **Lazy Loading** - All features loaded on-demand
5. **Type Safety** - Full TypeScript coverage
6. **Accessibility** - ARIA labels, keyboard navigation

## 🧪 Development

```bash
# Run dev server
npm start

# Run tests
npm test

# Lint code
npm run lint

# Build production
npm run build
```

## 📄 License

Proprietary - OmInsights
