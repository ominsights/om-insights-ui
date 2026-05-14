# iOS Packaging Readiness

## Bundle identity

- Bundle ID target: `com.ominsights.app`
- App display name: `OmInsights`

## Apple account and signing prerequisites (external)

- Apple Developer Program membership.
- App ID created in Apple Developer portal.
- Distribution certificate(s) and provisioning profile(s).
- App Store Connect app record.

## Build artifact contract

- Web artifact used by wrappers: `dist/admin-portal/browser`
- Production build command:
  - `CI=true npm run build -- --configuration=production`

## TestFlight release path

1. Build web bundle and sync into iOS shell.
2. Archive build in Xcode.
3. Upload to App Store Connect.
4. Add internal testers, then external testers.
5. Execute real-device iPhone/iPad smoke tests.
6. Resolve review feedback before App Store submission.

## iOS icon/splash requirements

- App Store icon: 1024x1024 PNG (no transparency).
- iOS app icon set generated for all required sizes.
- Launch/splash visuals aligned with brand and safe areas.

## Privacy and policy requirements

- App Privacy (nutrition labels) completed in App Store Connect.
- ATT (App Tracking Transparency) check:
  - if tracking is used, permission prompt and purpose text are required;
  - if not tracking, ensure declarations explicitly say so.
- Privacy policy URL and terms URL must be live.

## Minimum iOS target recommendation

- Recommended baseline: iOS 15+ for modern WebView stability.
- Confirm against actual Capacitor/Xcode project settings at packaging time.

## Production checklist

- [ ] `typecheck` and production build pass.
- [ ] PWA metadata and production bundle validations pass.
- [ ] Bundle ID verified (`com.ominsights.app`).
- [ ] Certificates/profiles available and valid.
- [ ] TestFlight smoke pass completed on physical devices.
- [ ] Store metadata finalized (no TODO placeholders).
- [ ] Privacy/terms/support URLs are live and legally approved.
