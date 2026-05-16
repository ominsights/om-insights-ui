import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const appRoot = path.join(root, 'src', 'app');
const scanRoots = ['core', 'features/owner', 'shared', 'layout']
  .map(segment => path.join(appRoot, segment))
  .filter(segmentPath => fs.existsSync(segmentPath));

const issues = [];

function walk(dir) {
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const files = [];
  for (const entry of entries) {
    const fullPath = path.join(dir, entry.name);
    if (entry.isDirectory()) {
      files.push(...walk(fullPath));
    } else if (/\.(ts|html)$/.test(entry.name)) {
      files.push(fullPath);
    }
  }
  return files;
}

function relative(filePath) {
  return path.relative(root, filePath);
}

const concreteVerticalImportPattern =
  /from\s+['"][^'"]*(?:verticals\/[^'"]+\/(?:services|models|pages|components)|@verticals\/[^'"]+\/(?:services|models|pages|components))[^'"]*['"]/;
const literalDomainBranchPattern =
  /domain\s*(?:===|==)\s*['"](?:legal|ca|clinic|healthcare|medical)['"]/;

for (const file of scanRoots.flatMap(walk)) {
  const source = fs.readFileSync(file, 'utf8');
  if (concreteVerticalImportPattern.test(source)) {
    issues.push(`${relative(file)} imports a concrete vertical implementation from Shell/core/shared code.`);
  }
  if (literalDomainBranchPattern.test(source)) {
    issues.push(`${relative(file)} branches Shell/core/shared code on a concrete domain literal.`);
  }
}

const verticalRoutesPath = path.join(appRoot, 'verticals', 'vertical.routes.ts');
if (fs.existsSync(verticalRoutesPath)) {
  const source = fs.readFileSync(verticalRoutesPath, 'utf8');
  if (/redirectTo:\s*['"]legal['"]/.test(source)) {
    issues.push('src/app/verticals/vertical.routes.ts must not default /my/business/vertical to legal.');
  }
}

if (issues.length) {
  console.error('[ui-boundaries] Boundary validation failed:');
  for (const issue of issues) {
    console.error(`- ${issue}`);
  }
  process.exit(1);
}

console.log('[ui-boundaries] Validation passed.');
