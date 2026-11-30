import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, '..');
const distDir = path.join(rootDir, 'dist');

const EXCLUDED_DIRS = new Set([
  '.git',
  '.netlify',
  '.vscode',
  '.idea',
  'dist',
  'node_modules',
  'dashboard-src',
  'scripts',
]);

const EXCLUDED_FILES = new Set([
  '.gitignore',
  'netlify.toml',
  'package.json',
  'package-lock.json',
  'patient_consent_records_schema.sql',
  'Thumbs.db',
  'ehthumbs.db',
  'Desktop.ini',
  'desktop.ini',
]);

const EXCLUDED_EXTENSIONS = new Set(['.sql', '.md', '.log']);

fs.rmSync(distDir, { recursive: true, force: true });
fs.mkdirSync(distDir, { recursive: true });

for (const entry of fs.readdirSync(rootDir, { withFileTypes: true })) {
  const name = entry.name;
  const srcPath = path.join(rootDir, name);
  const destPath = path.join(distDir, name);

  if (entry.isDirectory()) {
    if (EXCLUDED_DIRS.has(name) || name.startsWith('.')) continue;
    fs.cpSync(srcPath, destPath, { recursive: true });
  } else if (entry.isFile()) {
    if (EXCLUDED_FILES.has(name)) continue;
    const ext = path.extname(name).toLowerCase();
    if (EXCLUDED_EXTENSIONS.has(ext)) continue;
    if (name.startsWith('.') && name !== '_redirects' && name !== '_headers') continue;
    fs.copyFileSync(srcPath, destPath);
  }
}

console.log('Packed static site + dashboard into dist/');

