# PWA Readiness Checklist

## Objective

Make OmInsights web app installable and stable as an app-shell candidate without changing runtime business behavior.

## Required metadata and config

### HTML (`src/index.html`)

- [ ] `<link rel="manifest" href="manifest.webmanifest">` exists
- [ ] `<meta name="viewport" content="... viewport-fit=cover">` exists
- [ ] `<meta name="theme-color">` configured
- [ ] Apple mobile web-app meta tags configured
- [ ] Icons linked for Apple touch / favicon
- [ ] Font loading does not block first paint on install path

### Manifest (`public/manifest.webmanifest`)

- [ ] `name`, `short_name`, `start_url`, `scope`, `display`, `background_color`, `theme_color`
- [ ] `description` present
- [ ] Maskable icon present in an install-compatible format
- [x] PNG icon at 192x192
- [x] PNG icon at 512x512
- [ ] At least one additional icon for home-screen thumb targets (e.g. 180x180)
- [ ] `orientation` and `lang` are set intentionally
- [ ] No private/dev-only endpoints hardcoded in manifest

### App-shell behavior

- [ ] Safe-area handling exists for top/bottom fixed regions.
- [ ] Primary actions remain reachable at 320/375/390/430/768/1024/1440+.
- [ ] Scrollable overlays and drawers stay within viewport.
- [ ] Keyboard open/close state does not trap composer/CTA.

## Automated checks

### Build/metadata

- `npm run build`
- `npm run build -- --configuration=production`
- `npm run validate:pwa-metadata`

### App installability + regressions

- Run mobile screenshot and interaction suites before/after release:
  - `npm run screenshots -- --mode=mock`
  - `npx playwright test -c tests/responsive/playwright.responsive.config.ts tests/responsive/mobile-interactions.spec.ts`

### Production artifact sanity

- `npm run validate:prod-build` (ensures no obvious secrets/local endpoints in built artifacts)

## Optional browser-side checks

- Chromium/Edge install prompt appears.
- Installed app opens to expected route and preserves shell navigation.
- Home screen icon and splash visuals are not blank.
- Reinstall does not duplicate storage/state unexpectedly on repeated install/uninstall.

## Fail conditions (block ship)

- Cannot install from browser in target mobile Safari/Chrome workflows.
- App shell cannot launch offline with no critical JS exception.
- Fixed app bars hide primary controls on small widths.
- Keyboard causes action controls (chat input, search, submit) to be unreachable.

## Sign-off rule

Ship readiness for PWA requires:
- Build pass + manifest validation pass + responsive suite + interaction suite without newly introduced P0/P1 blockers.
