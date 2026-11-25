import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dir = path.join(root, 'output', 'src', 'i18n');
const langs = ['en', 'lv', 'ru'];
const tables = Object.fromEntries(
  langs.map((l) => [l, JSON.parse(fs.readFileSync(path.join(dir, `${l}.json`), 'utf8'))]),
);

const first10 = (list) => list.slice(0, 10).join(', ') + (list.length > 10 ? ` (+${list.length - 10} more)` : '');
const tokens = (s) => [...new Set(String(s).match(/\{[a-z_]+\}/g) || [])].sort().join(' ');

test('i18n files are flat objects of strings', () => {
  for (const l of langs) {
    const t = tables[l];
    assert.ok(t && typeof t === 'object' && !Array.isArray(t), `${l}.json is not an object`);
    const bad = Object.keys(t).filter((k) => typeof t[k] !== 'string');
    assert.equal(bad.length, 0, `${l}.json non-string values for keys: ${first10(bad)}`);
  }
});

test('i18n files have identical key sets', () => {
  const base = Object.keys(tables.en);
  for (const l of ['lv', 'ru']) {
    const keys = Object.keys(tables[l]);
    const diff = [
      ...base.filter((k) => !(k in tables[l])).map((k) => `missing ${k}`),
      ...keys.filter((k) => !(k in tables.en)).map((k) => `extra ${k}`),
    ];
    assert.equal(diff.length, 0, `${l}.json differs from en.json: ${first10(diff)}`);
  }
});

test('i18n values are never empty', () => {
  for (const l of langs) {
    const empty = Object.keys(tables[l]).filter((k) => String(tables[l][k]).trim() === '');
    assert.equal(empty.length, 0, `${l}.json empty values for keys: ${first10(empty)}`);
  }
});

test('i18n placeholders match across languages', () => {
  for (const l of ['lv', 'ru']) {
    const diff = Object.keys(tables.en).filter((k) => k in tables[l] && tokens(tables.en[k]) !== tokens(tables[l][k]));
    assert.equal(diff.length, 0, `${l}.json placeholders differ from en.json for keys: ${first10(diff)}`);
  }
});
