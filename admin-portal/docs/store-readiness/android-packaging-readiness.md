# Android Packaging Readiness

## Package identity

- Application ID: `com.ominsights.app`
- Release track names:
  - internal testing
  - closed testing
  - production

## Packaging choice: TWA vs Capacitor

- Recommended default: **Capacitor Android** for long-term iOS/Android parity.
- Use **TWA** when Android-first speed is critical and native APIs are not needed.

## Build artifact contract

- Web artifact used by wrappers: `dist/admin-portal/browser`
- Production build command:
  - `CI=true npm run build -- --configuration=production`

## Signing and Play requirements (external)

- Upload keystore:
  - keystore file (`.jks` or `.keystore`)
  - key alias
  - key passwords
- Play App Signing enrollment in Play Console.
- Internal app sharing/test track access.

## Version strategy

- `versionCode`: monotonically increasing integer per release.
- `versionName`: semantic (`major.minor.patch`) aligned to release notes.
- Recommended mapping:
  - `versionCode` increments every upload.
  - `versionName` increments per externally visible release.

## Android asset requirements

- App icon: 512x512 PNG for Play listing.
- Feature graphic: 1024x500 PNG.
- Adaptive icon layers for native shell:
  - foreground PNG/SVG source
  - background color/asset
- Phone and tablet screenshots per Play requirements.

## Internal testing release path

1. Build web bundle.
2. Sync/copy into Android shell (Capacitor/TWA flow).
3. Build signed `aab`.
4. Upload to internal testing track.
5. Run smoke tests on real Android devices.
6. Promote to closed testing, then production.

## Production checklist

- [ ] `typecheck` and production build pass.
- [ ] PWA metadata and production bundle validations pass.
- [ ] Android package ID confirmed (`com.ominsights.app`).
- [ ] Signing artifacts available and verified.
- [ ] Store metadata finalized (no TODO placeholders).
- [ ] Privacy policy and support URLs are live.
- [ ] Real-device Android Chrome + installed shell QA passed.
