# Release Assets Checklist

## Required folder structure (repo-side)

- `assets/store/source/` for editable source files (`.fig`, `.psd`, `.ai`, etc.)
- `assets/store/android/` for Android-specific exports
- `assets/store/ios/` for iOS-specific exports
- `assets/store/screenshots/` for finalized store screenshots

## Naming convention

- Icon files:
  - `ominsights-icon-{size}.png`
  - example: `ominsights-icon-1024.png`
- Splash files:
  - `ominsights-splash-{platform}-{size}.png`
- Screenshot files:
  - `screen-{platform}-{device}-{flow}-{index}.png`
  - example: `screen-ios-iphone-67-chat-01.png`

## Branding assets

- [ ] Master app icon source exists in `assets/store/source/`.
- [ ] App icon 1024x1024 PNG for App Store.
- [ ] App icon 512x512 PNG for Play Store.
- [ ] Android adaptive icon source (foreground/background).
- [ ] iOS app icon set export plan complete.
- [ ] Splash/launch assets exported for wrapper path.
- [ ] Feature graphic 1024x500 for Play.

## Screenshot assets

- [ ] iPhone screenshot set.
- [ ] iPad screenshot set (if iPad supported).
- [ ] Android phone screenshot set.
- [ ] Android tablet screenshot set (if required by listing).
- [ ] Screenshots captured from release-candidate build.

## Legal/policy linked assets

- [ ] Privacy policy URL.
- [ ] Terms URL.
- [ ] Support URL/contact email.
- [ ] Account deletion instructions URL or support workflow.
- [ ] AI disclaimer and data-handling statements approved.

## QA and release evidence artifacts

- [ ] Responsive screenshot suite output archive.
- [ ] Mobile interaction test output archive.
- [ ] Production build and validation logs.
- [ ] Version-to-artifact mapping.

## Pre-submission hard gates

- [ ] No placeholder URLs in store metadata.
- [ ] No unresolved legal TODO placeholders.
- [ ] Icon/splash exports pass quality review.
- [ ] Product/legal/ops signoff complete.
