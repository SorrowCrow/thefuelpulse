import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const src = path.join(root, 'output', 'src');
const SKIP = new Set(['node_modules', '.git', 'dist', '.astro', '.wrangler']);

// Plain recursive walk, symlinks are not followed.
function walk(dir, out = []) {
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isSymbolicLink() || SKIP.has(e.name)) continue;
    const p = path.join(dir, e.name);
    if (e.isDirectory()) walk(p, out);
    else if (e.isFile()) out.push(p);
  }
  return out;
}

const rel = (p) => path.relative(root, p);
const lines = (p) => fs.readFileSync(p, 'utf8').split('\n');

function hits(files, re) {
  const found = [];
  for (const f of files) {
    lines(f).forEach((line, i) => {
      if (re.test(line)) found.push(`${rel(f)}:${i + 1}`);
    });
  }
  return found;
}

const srcFiles = walk(src);
const ext = (...exts) => srcFiles.filter((f) => exts.some((x) => f.endsWith(x)));

test('no tailwind.config file anywhere', () => {
  const found = walk(root).filter((f) => /^tailwind\.config\./.test(path.basename(f))).map(rel);
  assert.equal(found.length, 0, `tailwind.config file found: ${found.join(', ')}`);
});

test('no @apply in css or astro files', () => {
  const found = hits(ext('.css', '.astro'), /@apply\b/);
  assert.equal(found.length, 0, `@apply found at: ${found.join(', ')}`);
});

// Hex colors exist today in .astro files (PriceChart, StationPriceChart, BaseLayout
// meta theme-color) and in utils/chartHelpers.ts, so only css files are checked.
test('no hex colors in css files', () => {
  const found = hits(ext('.css'), /(?<![\w&])#(?:[0-9a-fA-F]{3,4}|[0-9a-fA-F]{6}|[0-9a-fA-F]{8})\b/);
  assert.equal(found.length, 0, `hex color found at: ${found.join(', ')}`);
});

test('@astrojs/tailwind is not used', () => {
  const pkg = JSON.parse(fs.readFileSync(path.join(root, 'output', 'package.json'), 'utf8'));
  for (const section of ['dependencies', 'devDependencies']) {
    assert.ok(!(pkg[section] && '@astrojs/tailwind' in pkg[section]), `output/package.json ${section} has @astrojs/tailwind`);
  }
  const cfg = fs.readFileSync(path.join(root, 'output', 'astro.config.mjs'), 'utf8');
  assert.ok(!cfg.includes('@astrojs/tailwind'), 'output/astro.config.mjs mentions @astrojs/tailwind');
});

test('no react imports in source', () => {
  const found = hits(ext('.astro', '.ts', '.js', '.mjs'), /from\s+['"]react['"]/);
  assert.equal(found.length, 0, `react import found at: ${found.join(', ')}`);
});

test('tsconfig has no jsx settings', () => {
  const ts = JSON.parse(fs.readFileSync(path.join(root, 'output', 'tsconfig.json'), 'utf8'));
  assert.equal(ts.extends, 'astro/tsconfigs/strict', `output/tsconfig.json extends ${JSON.stringify(ts.extends)}`);
  const co = ts.compilerOptions || {};
  assert.ok(!('jsx' in co), 'output/tsconfig.json compilerOptions.jsx is set');
  assert.ok(!('jsxImportSource' in co), 'output/tsconfig.json compilerOptions.jsxImportSource is set');
});
