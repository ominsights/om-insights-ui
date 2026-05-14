# Screenshot Requirements (Draft)

## Device classes to capture

### iOS

- iPhone 6.7"
- iPhone 6.5"
- iPhone 5.5" (legacy coverage)
- iPad 12.9" (required for iPad form factors)

### Android

- 7.0" tablet (optional if tablet-first features are used)
- 10" tablet (if dedicated tablet flows differ)
- Phones: 6.0"–7.0" landscape/portrait for common density variants

## Required capture targets from OmInsights

- Auth/login
- Register/onboarding start
- Owner dashboard
- Workspace shell
- Documents list + document detail
- Ask AI/chat composer and response view
- Tool catalog and tool request flow
- KB management and KB selector
- Session history
- Settings/profile

## Capture style

- Use production build, not mock data.
- Keep header states visible where it affects first-use clarity.
- Include at least one empty-state and one loaded-state screenshot per major screen.
- Avoid overlays, tooltips, and temporary debug banners.

## Accessibility quality checks in screenshots

- No unreadable tiny text.
- Minimum touch targets should remain discernible at device scale.
- Primary actions not clipped in each viewport.
- Avoid horizontal overflow for document/tool lists.
