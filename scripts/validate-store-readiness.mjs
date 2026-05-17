import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const docsRoot = path.resolve(root, '..', 'ominsights-docs', 'om-insights-ui', 'mobile-readiness');
const failures = [];
const warnings = [];

function rel(filePath) {
  return path.relative(root, filePath);
}

function rootPath(relativePath) {
  return path.join(root, relativePath);
}

function fail(message) {
  failures.push(message);
}

function warn(message) {
  warnings.push(message);
}

function requireFile(relativePath, label = relativePath) {
  const filePath = rootPath(relativePath);
  if (!fs.existsSync(filePath) || !fs.statSync(filePath).isFile()) {
    fail(`${label} is missing: ${relativePath}`);
    return false;
  }

  return true;
}

function requireDir(relativePath, label = relativePath) {
  const dirPath = rootPath(relativePath);
  if (!fs.existsSync(dirPath) || !fs.statSync(dirPath).isDirectory()) {
    fail(`${label} is missing: ${relativePath}`);
    return false;
  }

  return true;
}

function readText(relativePath) {
  return fs.readFileSync(rootPath(relativePath), 'utf8');
}

function readJson(relativePath) {
  return JSON.parse(readText(relativePath));
}

[
  ['package.json', 'package manifest'],
  ['capacitor.config.ts', 'Capacitor packaging config'],
  ['public/manifest.webmanifest', 'PWA manifest'],
  ['src/index.html', 'HTML app shell'],
  ['assets/store/README.md', 'store asset workspace README'],
].forEach(([relativePath, label]) => requireFile(relativePath, label));

[
  ['assets/store/source', 'editable store source asset folder'],
  ['assets/store/ios', 'iOS store asset folder'],
  ['assets/store/android', 'Android store asset folder'],
  ['assets/store/screenshots', 'store screenshot folder'],
].forEach(([relativePath, label]) => requireDir(relativePath, label));

if (fs.existsSync(rootPath('package.json'))) {
  const pkg = readJson('package.json');
  const scripts = pkg.scripts ?? {};
  [
    'validate:pwa-metadata',
    'validate:prod-build',
    'validate:store-readiness',
    'verify:release',
  ].forEach((scriptName) => {
    if (typeof scripts[scriptName] !== 'string' || scripts[scriptName].trim() === '') {
      fail(`package.json is missing script: ${scriptName}`);
    }
  });

  if (!scripts['verify:release']?.includes('validate:store-readiness')) {
    fail('verify:release must run validate:store-readiness.');
  }
}

if (fs.existsSync(rootPath('capacitor.config.ts'))) {
  const config = readText('capacitor.config.ts');
  const requiredConfigFragments = [
    "appId: 'com.ominsights.app'",
    "appName: 'OmInsights'",
    "webDir: 'dist/om-insights-ui/browser'",
  ];

  for (const fragment of requiredConfigFragments) {
    if (!config.includes(fragment)) {
      fail(`capacitor.config.ts missing expected fragment: ${fragment}`);
    }
  }
}

if (fs.existsSync(rootPath('public/manifest.webmanifest'))) {
  const manifest = readJson('public/manifest.webmanifest');

  if (manifest.display !== 'standalone') {
    fail(`manifest display must be standalone for installed app behavior. Found: ${manifest.display}`);
  }

  if (manifest.scope !== '/') {
    fail(`manifest scope must stay at '/' for SPA store wrappers. Found: ${manifest.scope}`);
  }

  if (manifest.prefer_related_applications) {
    fail('manifest must not prefer related native applications before store package IDs are live.');
  }

  const iconSizes = new Set((manifest.icons ?? []).map((icon) => icon?.sizes).filter(Boolean));
  for (const requiredSize of ['180x180', '192x192', '512x512']) {
    if (!iconSizes.has(requiredSize)) {
      fail(`manifest is missing ${requiredSize} icon metadata.`);
    }
  }
}

if (fs.existsSync(rootPath('src/index.html'))) {
  const indexHtml = readText('src/index.html');
  [
    'viewport-fit=cover',
    'apple-mobile-web-app-capable',
    'apple-mobile-web-app-title',
    'apple-touch-icon',
  ].forEach((fragment) => {
    if (!indexHtml.includes(fragment)) {
      fail(`src/index.html missing mobile app-shell metadata: ${fragment}`);
    }
  });
}

if (fs.existsSync(rootPath('.gitignore'))) {
  const gitignore = readText('.gitignore');
  if (!gitignore.includes('/.clawpatch/')) {
    fail('.gitignore must ignore /.clawpatch/ local patch state.');
  }
}

const docs = [
  'README.md',
  'capacitor-readiness-plan.md',
  'pwa-readiness-checklist.md',
  'store-readiness/android-packaging-readiness.md',
  'store-readiness/ios-packaging-readiness.md',
  'store-readiness/release-assets-checklist.md',
  'store-readiness/app-store-metadata-template.md',
  'store-readiness/play-store-metadata-template.md',
  'store-readiness/privacy-data-safety-template.md',
];

if (fs.existsSync(docsRoot)) {
  for (const doc of docs) {
    const docPath = path.join(docsRoot, doc);
    if (!fs.existsSync(docPath)) {
      fail(`mobile readiness doc missing: ${path.relative(path.dirname(root), docPath)}`);
    }
  }
} else {
  warn(`mobile readiness docs not found beside this checkout: ${rel(docsRoot)}`);
}

[
  'Apple Developer and Google Play Console setup',
  'Store signing credentials and provisioning profiles',
  'Final store-approved screenshots, feature graphics, and 1024px app icon',
  'Live privacy, terms, support, and account-deletion URLs',
  'Physical iOS/Android device QA and TestFlight/internal-track smoke tests',
].forEach((gate) => warn(`external gate not validated by repo script: ${gate}`));

if (warnings.length > 0) {
  for (const message of warnings) {
    console.warn(`[store-readiness] WARNING: ${message}`);
  }
}

if (failures.length > 0) {
  for (const message of failures) {
    console.error(`[store-readiness] ERROR: ${message}`);
  }

  throw new Error(`Store readiness validation failed with ${failures.length} error(s).`);
}

console.log('[store-readiness] Repo-side store readiness checks passed.');
