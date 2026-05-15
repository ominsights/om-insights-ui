import fs from 'node:fs';
import path from 'node:path';

const distCandidates = [
  path.resolve(process.cwd(), 'dist/om-insights-ui/browser'),
  path.resolve(process.cwd(), 'dist/om-insights-ui'),
];
const distDir = distCandidates.find((candidate) => fs.existsSync(candidate));

if (!distDir) {
  throw new Error('Production dist directory not found. Run ng build --configuration=production first.');
}

const requiredArtifacts = [
  'index.html',
  'manifest.webmanifest',
  'icons/icon-192.png',
  'icons/icon-512.png',
];

const forbidden = [
  /http:\/\/localhost:\d+/i,
  /http:\/\/127\.0\.0\.1:\d+/i,
  /mongodb(\+srv)?:\/\//i,
  /AKIA[0-9A-Z]{16}/,
  /-----BEGIN (RSA |EC |OPENSSH )?PRIVATE KEY-----/,
  /sk-[A-Za-z0-9]{20,}/,
];

function walk(dir: string): string[] {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) return walk(fullPath);
    return fullPath;
  });
}

const scanFiles = walk(distDir).filter((file) => /\.(js|html|css|json|map)$/.test(file));
const violations: Array<{ file: string; pattern: string }> = [];

for (const artifact of requiredArtifacts) {
  if (!fs.existsSync(path.join(distDir, artifact))) {
    violations.push({ file: path.relative(process.cwd(), path.join(distDir, artifact)), pattern: 'required production artifact missing' });
  }
}

const sourceMaps = scanFiles.filter((file) => file.endsWith('.map'));
if (sourceMaps.length > 0) {
  for (const file of sourceMaps) {
    violations.push({ file: path.relative(process.cwd(), file), pattern: 'production source map emitted' });
  }
}

for (const file of scanFiles) {
  const content = fs.readFileSync(file, 'utf8');
  for (const pattern of forbidden) {
    if (pattern.test(content)) {
      violations.push({ file: path.relative(process.cwd(), file), pattern: String(pattern) });
    }
  }
}

if (violations.length > 0) {
  console.table(violations);
  throw new Error(`Production build validation failed with ${violations.length} violation(s).`);
}

console.log(`Production build validation passed for ${path.relative(process.cwd(), distDir)}.`);
