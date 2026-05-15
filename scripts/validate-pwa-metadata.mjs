import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const manifestPath = path.join(root, 'public', 'manifest.webmanifest');
const indexPath = path.join(root, 'src', 'index.html');

function fail(message) {
  console.error(`[pwa-metadata] ERROR: ${message}`);
  process.exitCode = 1;
}

const requiredManifestKeys = [
  'name',
  'short_name',
  'start_url',
  'scope',
  'display',
  'background_color',
  'theme_color',
  'description',
  'icons',
  'lang',
];

const requiredIndexFragments = [
  'rel="manifest"',
  'name="viewport"',
  'name="theme-color"',
  'name="apple-mobile-web-app-capable"',
  'name="apple-mobile-web-app-title"',
  'name="apple-mobile-web-app-status-bar-style"',
  'rel="apple-touch-icon"',
  'meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover"',
];

if (!fs.existsSync(manifestPath)) {
  fail(`Manifest not found: ${manifestPath}`);
  process.exit(process.exitCode);
}

if (!fs.existsSync(indexPath)) {
  fail(`Index file not found: ${indexPath}`);
  process.exit(process.exitCode);
}

const manifest = JSON.parse(fs.readFileSync(manifestPath, 'utf8'));
const indexHtml = fs.readFileSync(indexPath, 'utf8');

const hasSafeRelativePath = (value) => typeof value === 'string' && value.startsWith('/') && !/^https?:\/\//.test(value);

if (!hasSafeRelativePath(manifest.start_url)) {
  fail(`manifest.start_url must be a safe same-origin path. Found: ${manifest.start_url}`);
}

if (!hasSafeRelativePath(manifest.scope)) {
  fail(`manifest.scope must be a safe same-origin path. Found: ${manifest.scope}`);
}

if (manifest.scope !== '/') {
  fail(`manifest.scope is expected to be '/' for this SPA deployment profile. Found: ${manifest.scope}`);
}

if (manifest.id && typeof manifest.id === 'string' && manifest.id.startsWith('http')) {
  fail(`manifest.id should be app-relative for current deployment profile. Found: ${manifest.id}`);
}

if (manifest.shortcuts !== undefined && !Array.isArray(manifest.shortcuts)) {
  fail('manifest.shortcuts should be an array if provided.');
}

if (Array.isArray(manifest.shortcuts) && manifest.shortcuts.length > 0) {
  const invalidShortcut = manifest.shortcuts.find((shortcut) => {
    const url = shortcut?.url;
    return !url || !hasSafeRelativePath(url) || !url.startsWith(manifest.scope || '/');
  });

  if (invalidShortcut) {
    fail(`manifest shortcut url is invalid for current scope: ${invalidShortcut?.url}`);
  }
}

const missingManifest = requiredManifestKeys.filter((k) => !Object.prototype.hasOwnProperty.call(manifest, k));
if (missingManifest.length) {
  fail(`Manifest missing required keys: ${missingManifest.join(', ')}`);
}

if (!Array.isArray(manifest.icons) || manifest.icons.length < 2) {
  fail(`Manifest should define at least 2 icons for installability checks.`);
}

const iconIssues = manifest.icons
  .map((icon, idx) => {
    const src = icon?.src;
    const ok = typeof src === 'string' && fs.existsSync(path.join(root, 'public', src));
    return ok ? null : `icon[${idx}] path missing in public/: ${src}`;
  })
  .filter(Boolean);

const iconSizes = new Set(
  manifest.icons
    .filter((icon) => typeof icon?.sizes === 'string')
    .map((icon) => icon.sizes),
);

if (!iconSizes.has('192x192') || !iconSizes.has('512x512')) {
  fail(`Manifest is missing required installable icon sizes 192x192/512x512. Found sizes: ${Array.from(iconSizes).join(', ') || '(none)'}`);
}

const svgIcon = manifest.icons.find((icon) => icon?.type === 'image/svg+xml');
if (svgIcon) {
  fail(`Manifest icon type image/svg+xml found (${svgIcon.src}). Prefer PNG for store-installability checks.`);
}

if (iconIssues.length) {
  iconIssues.forEach((issue) => fail(issue));
}

const missingIndexFragments = requiredIndexFragments.filter((fragment) => !indexHtml.includes(fragment));
if (missingIndexFragments.length) {
  fail(`index.html missing required fragments: ${missingIndexFragments.join(', ')}`);
}

if (manifest.prefer_related_applications) {
  fail('manifest has prefer_related_applications=true while store packaging is not enabled in this repo');
}

if (process.exitCode) {
  console.error('[pwa-metadata] Validation failed.');
  process.exit(process.exitCode);
}

console.log('[pwa-metadata] Validation passed.');
process.exit(0);
