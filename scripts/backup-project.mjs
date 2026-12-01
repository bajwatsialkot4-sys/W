import { execFileSync } from 'node:child_process';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';

const ROOT_DIR = process.cwd();
const BACKUPS_DIR = path.join(ROOT_DIR, 'backups');
const MANIFEST_PATH = path.join(ROOT_DIR, 'BACKUP_VERSIONS.json');

const EXCLUDED_DIRS = new Set([
  'node_modules',
  'dist',
  'build',
  'coverage',
  '.git',
  'backups',
  '.aistudio',
]);

const EXCLUDED_PREFIXES = ['public/assets/aistudio'];

function isExcludedFile(relPosix, name) {
  if (name === '.DS_Store' || name.endsWith('.log')) return true;
  if (name === '.env' || (name.startsWith('.env.') && name !== '.env.example')) {
    return true;
  }
  for (const prefix of EXCLUDED_PREFIXES) {
    if (relPosix === prefix || relPosix.startsWith(`${prefix}/`)) {
      return true;
    }
  }
  return false;
}

function collectFiles(currentDir, collected = []) {
  const entries = fs.readdirSync(currentDir, { withFileTypes: true });
  entries.sort((a, b) => a.name.localeCompare(b.name));

  for (const entry of entries) {
    const absPath = path.join(currentDir, entry.name);
    const relPath = path.relative(ROOT_DIR, absPath);
    const relPosix = relPath.split(path.sep).join('/');

    if (entry.isDirectory()) {
      if (EXCLUDED_DIRS.has(entry.name)) continue;
      if (EXCLUDED_PREFIXES.some((p) => relPosix === p || relPosix.startsWith(`${p}/`))) {
        continue;
      }
      collectFiles(absPath, collected);
    } else if (entry.isFile()) {
      if (isExcludedFile(relPosix, entry.name)) continue;
      collected.push(relPosix);
    }
  }

  return collected;
}

function getGitCommitId() {
  try {
    return execFileSync('git', ['rev-parse', '--short', 'HEAD'], {
      cwd: ROOT_DIR,
      stdio: ['ignore', 'pipe', 'ignore'],
      encoding: 'utf8',
    }).trim();
  } catch {
    return 'Not initialized (standalone workspace)';
  }
}

function getProjectVersion() {
  try {
    const pkg = JSON.parse(fs.readFileSync(path.join(ROOT_DIR, 'package.json'), 'utf8'));
    return pkg.version || '0.0.0';
  } catch {
    return '0.0.0';
  }
}

function readManifest() {
  if (!fs.existsSync(MANIFEST_PATH)) return [];
  try {
    const parsed = JSON.parse(fs.readFileSync(MANIFEST_PATH, 'utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function parseChangeNoteArg() {
  const idx = process.argv.indexOf('--note');
  if (idx !== -1 && process.argv[idx + 1]) {
    return process.argv[idx + 1].trim();
  }
  return 'Full verified W LORD MARKET source code, catalog, backup utility, security rules, and recovery docs';
}

function main() {
  fs.mkdirSync(BACKUPS_DIR, { recursive: true });

  const manifest = readManifest();
  const nextNumber =
    manifest.reduce((maxNum, entry) => Math.max(maxNum, Number(entry.backupNumber) || 0), 0) + 1;
  const now = new Date();
  const dateStamp = now.toISOString().slice(0, 10);
  const timeStamp = now.toISOString().slice(11, 19).replace(/:/g, '');

  let zipRel = `backups/W_LORD_MARKET_Backup_${nextNumber}_${dateStamp}.zip`;
  if (fs.existsSync(path.join(ROOT_DIR, zipRel))) {
    zipRel = `backups/W_LORD_MARKET_Backup_${nextNumber}_${dateStamp}_${timeStamp}.zip`;
  }
  const zipAbs = path.join(ROOT_DIR, zipRel);

  const files = collectFiles(ROOT_DIR);

  const pyZipScript = `
import json, sys, zipfile, os
payload = json.load(sys.stdin)
zip_path = payload["zipPath"]
files = payload["files"]
with zipfile.ZipFile(zip_path, "w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
    for rel in files:
        if os.path.isfile(rel):
            zf.write(rel, arcname=rel)
`;

  execFileSync('python3', ['-c', pyZipScript], {
    cwd: ROOT_DIR,
    input: JSON.stringify({ zipPath: zipAbs, files }),
    stdio: ['pipe', 'inherit', 'inherit'],
  });

  const zipBuffer = fs.readFileSync(zipAbs);
  const sha256 = crypto.createHash('sha256').update(zipBuffer).digest('hex');

  const entry = {
    backupLabel: `W LORD MARKET Backup ${nextNumber}`,
    backupNumber: nextNumber,
    archiveFile: zipRel,
    createdAt: now.toISOString(),
    projectVersion: getProjectVersion(),
    gitCommitId: getGitCommitId(),
    databaseBackupDate: 'Export live JSON via Admin Console -> Backup & Recovery',
    changesIncluded: parseChangeNoteArg(),
    buildStatus: 'Pending Verification',
    fileCount: files.length,
    zipSizeBytes: zipBuffer.length,
    sha256,
  };

  manifest.push(entry);
  fs.writeFileSync(MANIFEST_PATH, JSON.stringify(manifest, null, 2) + '\n', 'utf8');

  console.log(`Created ${entry.backupLabel}: ${zipRel}`);
  console.log(`Files archived: ${files.length} | Size: ${(zipBuffer.length / 1024).toFixed(1)} KB`);
  console.log(`SHA-256: ${sha256}`);
  console.log('Run "npm run backup:verify" to validate contents, imports, secrets, and build.');
}

main();
