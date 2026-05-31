import fs from 'node:fs';
import path from 'node:path';

const root = process.cwd();
const appRoot = path.join(root, 'src', 'app');
const testsUnitRoot = path.join(root, 'tests', 'unit');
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

function lineCount(filePath) {
  return fs.readFileSync(filePath, 'utf8').split(/\r?\n/).length;
}

function collectEmptyDirs(dir) {
  if (!fs.existsSync(dir)) {
    return [];
  }

  const entries = fs.readdirSync(dir, { withFileTypes: true });
  const childEmptyDirs = entries
    .filter(entry => entry.isDirectory())
    .flatMap(entry => collectEmptyDirs(path.join(dir, entry.name)));

  const hasFile = entries.some(entry => entry.isFile());
  const hasNonEmptyDirectory = entries.some(entry =>
    entry.isDirectory() && !childEmptyDirs.includes(path.join(dir, entry.name))
  );

  if (!hasFile && !hasNonEmptyDirectory) {
    return [dir, ...childEmptyDirs];
  }
  return childEmptyDirs;
}

const concreteVerticalImportPattern =
  /from\s+['"][^'"]*(?:verticals\/[^'"]+\/(?:services|models|pages|components)|@verticals\/[^'"]+\/(?:services|models|pages|components))[^'"]*['"]/;
const literalDomainBranchPattern =
  /domain\s*(?:===|==)\s*['"](?:legal|ca|clinic|healthcare|medical)['"]/;
const forbiddenRuntimeImportPattern =
  /from\s+['"][^'"]*(?:@aws-sdk|aws-sdk|mongodb|redis|ioredis|mcp_server|context-engine|context_engine|file-processing|file_processor)[^'"]*['"]/;
const focusedAskAiRequestFields = [
  'metadata',
  'filters',
  'record_scope',
  'document_filenames',
  'active_tools',
];

const appFiles = fs.existsSync(appRoot) ? walk(appRoot) : [];

for (const file of scanRoots.flatMap(walk)) {
  const source = fs.readFileSync(file, 'utf8');
  if (concreteVerticalImportPattern.test(source)) {
    issues.push(`${relative(file)} imports a concrete vertical implementation from Shell/core/shared code.`);
  }
  if (literalDomainBranchPattern.test(source)) {
    issues.push(`${relative(file)} branches Shell/core/shared code on a concrete domain literal.`);
  }
}

for (const file of appFiles) {
  const source = fs.readFileSync(file, 'utf8');
  if (source.includes('contextEngineUrl')) {
    issues.push(`${relative(file)} references contextEngineUrl; UI must call Business Service, not CE directly.`);
  }
  if (forbiddenRuntimeImportPattern.test(source)) {
    issues.push(`${relative(file)} imports a backend/provider dependency that does not belong in Angular.`);
  }
}

const toolModelPath = path.join(appRoot, 'core', 'models', 'tool.model.ts');
if (fs.existsSync(toolModelPath)) {
  const source = fs.readFileSync(toolModelPath, 'utf8');
  const match = source.match(/export interface QueryRequest\s*\{(?<body>[\s\S]*?)\n\}/);
  const body = match?.groups?.body || '';
  for (const field of focusedAskAiRequestFields) {
    if (new RegExp(`\\b${field}\\b`).test(body)) {
      issues.push(`src/app/core/models/tool.model.ts QueryRequest exposes retired browser request field "${field}".`);
    }
  }
}

if (fs.existsSync(testsUnitRoot)) {
  for (const dir of collectEmptyDirs(testsUnitRoot)) {
    issues.push(`${relative(dir)} is an empty unit-test directory.`);
  }

  for (const file of walk(testsUnitRoot)) {
    const source = fs.readFileSync(file, 'utf8');
    if (/\b(?:describe|it|test)\.only\s*\(/.test(source)) {
      issues.push(`${relative(file)} contains a focused unit test.`);
    }
    if (/\b(?:describe|it|test)\.skip\s*\(/.test(source)) {
      issues.push(`${relative(file)} contains a skipped unit test.`);
    }
    if (/\b(?:fetch|XMLHttpRequest|WebSocket|EventSource)\b/.test(source)) {
      issues.push(`${relative(file)} references a live browser/network primitive; use HttpTestingController or fakes.`);
    }
    const maxLines = file.includes(`${path.sep}support${path.sep}`) ? 300 : 500;
    if (lineCount(file) > maxLines) {
      issues.push(`${relative(file)} has ${lineCount(file)} lines; split it by product behavior.`);
    }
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
