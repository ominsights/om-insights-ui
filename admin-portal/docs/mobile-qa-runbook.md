# Mobile QA Runbook (App-Shell / PWA Readiness)

## Purpose

This is a command-first + manual-first closure checklist for mobile and app-shell readiness before store packaging.

## Preconditions

- Production build artifact exists in `dist/admin-portal/browser`.
- Environment points to a valid test backend or stable mock profile.
- Test devices have room for PWA install.

## Automated gates (repo scripts)

- `npm run build`
- `npm run build -- --configuration=production`
- `npm run validate:pwa-metadata`
- `npm run validate:prod-build`
- `npm run verify:release`
- `npm run screenshots -- --mode=mock`
- `npx playwright test -c tests/responsive/playwright.responsive.config.ts tests/responsive/mobile-interactions.spec.ts`

## Manual QA checklist (strict, required before release)

### A. iPhone Safari (physical)

1. Open app URL in Safari.
2. Trigger install banner if available and install to home screen.
3. Launch installed shell; verify:
   - Safe area respected (notch/headline not hidden).
   - Primary nav and primary CTAs visible at both home and deep links.
4. Open chat/session screen.
   - Focus message composer.
   - Verify keyboard open does not hide send action or key fields.
5. Open and close modal/drawer repeatedly from list and chat screens.
6. Verify KB picker and project/tool chips remain horizontally scrollable and selectable.
7. Verify back navigation does not lose unsaved form states unexpectedly.
8. Test touch targets for close/cancel/send/menu actions.

### B. Android Chrome (physical)

1. Open app URL; open to install if supported.
2. Verify installed app and browser mode launch both render identically at base shell layout.
3. Test document upload flow:
   - open picker,
   - attach file,
   - verify progress and cancel paths.
4. Test chat composer with IME keyboard open/close transitions.
5. Test drawer/sidebar opening and closing by thumb zones.
6. Validate no horizontal overflow on dashboard/workspace tables.

### C. Installed PWA (both platforms)

1. Install from browser and launch from launcher.
2. Verify top/bottom app chrome remains stable and not overlaid by OS UI.
3. Switch apps and return; verify session continuity and no stuck modal lock.
4. Rotate where applicable and verify layout remains usable.
5. Validate deep link to dashboard/chat/KB from launcher.

### D. Keyboard-only desktop

1. Open main flows:
   - login/register
   - workspace navigation
   - documents list
   - chat composer
   - modal open/close actions
2. Confirm logical tab order.
3. Confirm visible focus ring on focused controls.
4. Confirm modal close returns focus to trigger.
5. Confirm `Esc` closes overlays when expected and not context-sensitive forms.

### E. Screen reader smoke

1. Enable VoiceOver / TalkBack.
2. Navigate:
   - primary nav
   - chat composer and send
   - one modal open/close
   - file picker control
3. Confirm controls have discernible names and labels.
4. Confirm dialog role semantics are announced.

## Pass/fail expectations

- Any blocker preventing primary action completion on one required screen = Fail.
- Any stuck focus trap in modal/drawer = Fail.
- Any unreadable touch target in 320–430 widths = Fail.
- Any installability break for web-to-PWA transition = Fail.

## Reporting format

- Record per viewport + platform.
- Record each fail with:
  - screen,
  - device/browser/OS,
  - exact steps,
  - screenshot/video,
  - expected fix owner.
