# OmInsights UI Principles & Guidelines

## Information Architecture — The Three Pillars

The owner portal is organized into three distinct areas, each with a clear job.
No information should be duplicated across these areas.

### 1. Dashboard = Attention + Account ("What needs me NOW")
- The user's morning briefing — surfaces things that need attention right now
- Notifications, alerts, deadlines (vertical-specific: hearing dates for legal, filing deadlines for CA)
- Account health: subscription plan, usage vitals (queries remaining, storage)
- Platform announcements (new tools, feature updates)
- Activity feed (what happened since last login)
- The Dashboard does NOT own any work data — it surfaces it from other parts of the system
- Clicking any notification/alert takes the user into My Business or Ask AI

### 2. My Business = Work ("My practice, my command center")
- The operational command center with its own left sidebar navigation
- Projects, documents, knowledge base — the actual work
- AI Tools specific to the business vertical
- Workflows, tool requests
- Practice analytics (tool usage, query patterns, document insights)
- Everything here changes based on the business vertical (legal vs CA vs consulting)
- The sidebar structure is vertical-agnostic; the content/labels adapt per domain

### 3. Ask AI = Action ("Do the thing")
- The primary product action — always one click away from any screen
- Stays as a top-level nav item, never buried inside My Business
- Context-aware: can be launched with a pre-selected tool or document

### Rules
- NEVER duplicate information across Dashboard and My Business
- Dashboard shows account/platform-level data; My Business shows practice/work-level data
- Analytics about the practice (tool usage, queries) lives in My Business, not Dashboard
- Account/billing analytics (plan usage, limits) lives in Dashboard
- New features that are vertical-agnostic go in Dashboard
- New features that are vertical-specific go in My Business
- When in doubt, ask: "Is this about the user's account or their work?" Account → Dashboard, Work → My Business

### Scalability Principle
- My Business sidebar can grow indefinitely (workflows, integrations, team, etc.) without touching the top nav
- Dashboard sections are pluggable — new notification types, deadline sources, and activity types can be added without restructuring
- The top nav stays clean: Dashboard, Ask AI, My Business, Settings — that's it

---

## Core Principle: Vertical-Agnostic Design

The UI must be **vertical-agnostic**. The platform supports multiple professional verticals (legal, CA, consulting, healthcare, etc.), and the UI should NOT hardcode any vertical-specific content.

### What This Means

1. **No hardcoded vertical names** in UI components
   - ❌ "Legal Tools", "For Lawyers", "CA Dashboard"
   - ✅ "Your Tools", "Professional Dashboard", "Your Workspace"

2. **Vertical is a data attribute**, not a code branch
   - User selects vertical during registration
   - Backend filters tools/features based on vertical
   - UI renders whatever data it receives

3. **Generic, professional messaging**
   - ❌ "Find legal precedents faster"
   - ✅ "Find what you need faster"
   - ❌ "Built for lawyers"
   - ✅ "Built for professionals"
   - ❌ "Tools tailored for Legal and CA professionals"
   - ✅ "Tools tailored for your profession and practice area"

4. **No vertical-specific icons in generic contexts**
   - ❌ Using ⚖️ (legal) emoji in dashboard hero sections
   - ✅ Using generic professional icons (laptop, briefcase, etc.)
   - Exception: Domain selection UI can show domain-specific icons
   
5. **Strictly No hard coding in the coed base everything should be comming from business servicecs API's**
   

## Naming Conventions

### Avoid These Terms in Code
- `pivot` - Internal strategy term, not a business concept
- `legal`, `ca`, `lawyer` - Vertical-specific, hardcoded in UI text

### Use These Instead
- `professional` - Generic term for users
- `vertical` - As a data field/attribute only
- `domain` - Business domain (interchangeable with vertical)
- `workspace` - User's working area
- `tools` - AI-powered features

## Component Organization

### File Structure
Every component should have separate files:
```
component-name/
├── component-name.component.ts    # Logic only
├── component-name.component.html  # Template
├── component-name.component.scss  # Styles
```

### Shared Components
Common UI elements go in `shared/components/`:
- Buttons, inputs, cards, badges
- Tool catalog, query interface
- Document upload, feedback forms

### Feature Components
Feature-specific components go in `features/`:
- Keep features isolated
- Don't import between feature modules
- Use shared components for common UI

## Data-Driven UI

### Tools Display
```typescript
// ✅ Good - Data-driven
tools$ = this.toolService.getToolsForUser();

// ❌ Bad - Hardcoded
legalTools = ['precedent_finder', 'contract_analyzer'];
```

### Vertical Selection
```typescript
// ✅ Good - Fetch from backend
verticals$ = this.configService.getVerticals();

// ❌ Bad - Hardcoded list
verticals = ['legal', 'ca', 'consulting'];
```

## UI Copy Guidelines

### Landing Page
- Focus on value proposition, not specific verticals
- "AI-powered tools for professionals"
- "Upload documents, query your data"
- "Get smarter with every use"

### Dashboard
- "Your Workspace" not "Legal Dashboard"
- "Your Tools" not "Legal Tools"
- "Recent Queries" not "Recent Legal Queries"

### Tool Descriptions
- Tool descriptions come from backend
- Don't override or hardcode in UI
- Display what the API returns

## State Management

### Use Manual Signal Stores
- Keep state in stores or services, not bloated components
- Components should stay thin and presentation-focused
- Business logic belongs in services/store actions
- Do not introduce `@ngrx/signals` patterns unless the repo explicitly migrates there; the current codebase uses manual Angular signals + computed state

### API Calls
- All API calls through services
- Don't call APIs directly from components
- Handle loading/error states consistently

## Styling

### Tailwind CSS
- Use Tailwind utility classes
- Keep custom CSS minimal
- Follow existing patterns

### Responsive Design
- Mobile-first approach
- Test on multiple screen sizes
- Use Tailwind breakpoints

## Error Handling

### User-Friendly Messages
- Don't expose technical errors
- Provide actionable guidance
- Log details for debugging

### Loading States
- Show spinners/skeletons
- Disable buttons during operations
- Provide feedback on actions

## Accessibility

- Use semantic HTML
- Include ARIA labels
- Support keyboard navigation
- Maintain color contrast

## Testing Philosophy

- Don't add tests unless requested
- Focus on making code correct first
- Manual testing for UI changes
