import { execFileSync, execSync } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const MANIFEST_PATH = path.join(ROOT_DIR, 'BACKUP_VERSIONS.json');

const REQUIRED_FILES = [
  'package.json',
  'index.html',
  'vite.config.ts',
  'tsconfig.json',
  'vercel.json',
  '.gitignore',
  '.env.example',
  'firebase-blueprint.json',
  'firebase-applet-config.json',
  'firestore.rules',
  'public/_redirects',
  'public/robots.txt',
  'public/sitemap.xml',
  'src/App.tsx',
  'src/main.tsx',
  'src/context/StoreContext.tsx',
  'src/services/firebase.ts',
  'src/services/authUtils.ts',
  'src/services/backupUtils.ts',
  'src/pages/Admin.tsx',
  'W_LORD_MARKET_RECOVERY_GUIDE.md',
  'ENVIRONMENT_BACKUP_CHECKLIST.md',
];

const FORBIDDEN_PREFIXES = ['node_modules/', 'dist/', 'build/', '.git/', 'backups/'];

const SECRET_PATTERNS = [
  { name: 'Private Key PEM Block', regex: /-----BEGIN [A-Z ]*PRIVATE KEY-----/ },
  { name: 'Stripe Live Secret Key', regex: /\bsk_live_[0-9a-zA-Z]{16,}\b/ },
  { name: 'GitHub Token', regex: /\bgh[pousr]_[0-9a-zA-Z]{20,}\b/ },
  { name: 'GitLab Token', regex: /\bglpat-[0-9a-zA-Z_-]{16,}\b/ },
  { name: 'AWS Access Key', regex: /\bAKIA[0-9A-Z]{16}\b/ },
];

function resolveImportInSet(fromFile, spec, archiveSet) {
  if (!spec.startsWith('./') && !spec.startsWith('../')) return true;
  const base = path.posix.normalize(path.posix.join(path.posix.dirname(fromFile), spec));
  const candidates = [
    base,
    `${base}.ts`,
    `${base}.tsx`,
    `${base}.js`,
    `${base}.jsx`,
    `${base}.json`,
    `${base}.css`,
    `${base}/index.ts`,
    `${base}/index.tsx`,
  ];
  return candidates.some((c) => archiveSet.has(c));
}

function inspectArchiveWithPython(zipAbs) {
  const pyInspect = `
import json, sys, zipfile
zip_path = sys.argv[1]
with zipfile.ZipFile(zip_path, "r") as zf:
    bad = zf.testzip()
    names = zf.namelist()
    texts = {}
    for name in names:
        if name.endswith((".ts", ".tsx", ".js", ".mjs", ".json", ".md", ".html", ".rules", ".example")):
            try:
                texts[name] = zf.read(name).decode("utf-8", errors="ignore")
            except Exception:
                pass
print(json.dumps({"corruptMember": bad, "names": names, "texts": texts}))
`;
  const raw = execFileSync('python3', ['-c', pyInspect, zipAbs], {
    cwd: ROOT_DIR,
    encoding: 'utf8',
    maxBuffer: 64 * 1024 * 1024,
  });
  return JSON.parse(raw);
}

function main() {
  if (!fs.existsSync(MANIFEST_PATH)) {
    throw new Error('BACKUP_VERSIONS.json not found. Run "npm run backup" first.');
  }

  const manifest = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
  if (!Array.isArray(manifest) || manifest.length === 0) {
    throw new Error('No backup entries found in BACKUP_VERSIONS.json.');
  }

  const fileArgIdx = process.argv.indexOf('--file');
  const targetEntry =
    fileArgIdx !== -1 && process.argv[fileArgIdx + 1]
      ? manifest.find((m) => m.archiveFile === process.argv[fileArgIdx + 1])
      : manifest[manifest.length - 1];

  if (!targetEntry) {
    throw new Error('Specified backup archive entry not found in manifest.');
  }

  const zipAbs = path.join(ROOT_DIR, targetEntry.archiveFile);
  if (!fs.existsSync(zipAbs)) {
    throw new Error(`Backup archive missing at ${targetEntry.archiveFile}`);
  }

  console.log(`Verifying ${targetEntry.backupLabel} (${targetEntry.archiveFile})...`);
  const inspected = inspectArchiveWithPython(zipAbs);

  if (inspected.corruptMember) {
    throw new Error(`ZIP integrity check failed on member: ${inspected.corruptMember}`);
  }

  const archiveSet = new Set(inspected.names);

  // 1. Required files check
  const missingFiles = REQUIRED_FILES.filter((req) => !archiveSet.has(req));
  if (missingFiles.length > 0) {
    throw new Error(`Missing required file(s) in backup: ${missingFiles.join(', ')}`);
  }

  // 2. Folder root & excluded files check
  const forbiddenMatches = inspected.names.filter(
    (n) =>
      FORBIDDEN_PREFIXES.some((p) => n.startsWith(p)) ||
      n === '.env' ||
      (n.startsWith('.env.') && n !== '.env.example')
  );
  if (forbiddenMatches.length > 0) {
    throw new Error(`Forbidden or secret file(s) found inside archive: ${forbiddenMatches.join(', ')}`);
  }

  const foldersPreservedOk =
    archiveSet.has('package.json') &&
    archiveSet.has('src/App.tsx') &&
    archiveSet.has('public/_redirects');

  // 3. Relative import path validation inside archived TS/TSX files
  const importRegex = /(?:import|export)\s+(?:[^'"]*?\s+from\s+)?['"]([^'"]+)['"]/g;
  const brokenImports = [];

  for (const [filePath, content] of Object.entries(inspected.texts)) {
    if (!filePath.endsWith('.ts') && !filePath.endsWith('.tsx')) continue;
    importRegex.lastIndex = 0;
    let match;
    while ((match = importRegex.exec(content)) !== null) {
      const spec = match[1];
      if (!resolveImportInSet(filePath, spec, archiveSet)) {
        brokenImports.push(`${filePath} -> "${spec}"`);
      }
    }
  }

  if (brokenImports.length > 0) {
    throw new Error(`Broken relative import(s) detected: ${brokenImports.join('; ')}`);
  }

  // 4. Secret leak scan
  const secretFindings = [];
  for (const [filePath, content] of Object.entries(inspected.texts)) {
    for (const pattern of SECRET_PATTERNS) {
      if (pattern.regex.test(content)) {
        secretFindings.push(`${filePath}: ${pattern.name}`);
      }
    }
  }

  if (secretFindings.length > 0) {
    throw new Error(`Sensitive credential leak detected in archive: ${secretFindings.join('; ')}`);
  }

  // 5. TypeScript, Firestore rules ESLint & Vite production build verification
  execSync('npx tsc --noEmit', { cwd: ROOT_DIR, stdio: 'inherit' });
  execSync('npx eslint firestore.rules', { cwd: ROOT_DIR, stdio: 'inherit' });
  execSync('npm run build', { cwd: ROOT_DIR, stdio: 'inherit' });

  targetEntry.buildStatus = 'Verified Passed';
  targetEntry.verificationStatus = {
    requiredFilesOk: true,
    foldersPreservedOk,
    importsValid: true,
    secretScanClean: true,
    buildPassed: true,
    verifiedAt: new Date().toISOString(),
  };

  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');
  console.log(`Verification PASSED for ${targetEntry.backupLabel}. Manifest updated.`);
}

main();
