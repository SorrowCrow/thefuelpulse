import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const dataDir = path.join(root, 'output', 'src', 'data');

const load = (name) => JSON.parse(fs.readFileSync(path.join(dataDir, name), 'utf8'));
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const isNumOrNull = (v) => v === null || isNum(v);
const isObj = (v) => v !== null && typeof v === 'object' && !Array.isArray(v);

test('every data json file parses', () => {
  const files = fs.readdirSync(dataDir).filter((f) => f.endsWith('.json'));
  assert.ok(files.includes('prices.json'), 'prices.json missing in output/src/data');
  assert.ok(files.includes('price-history.json'), 'price-history.json missing in output/src/data');
  for (const f of files) {
    assert.doesNotThrow(() => load(f), `${f} does not parse`);
  }
});

test('prices.json has numeric averages, currency and timestamp', () => {
  const p = load('prices.json');
  assert.ok(isObj(p.averages), 'prices.json: averages is not an object');
  for (const k of ['diesel', 'petrol_95', 'petrol_98']) {
    const v = p.averages[k];
    assert.ok(isNum(v) && v >= 0, `prices.json: averages.${k} is not a finite number >= 0 (got ${JSON.stringify(v)})`);
  }
  assert.ok(typeof p.currency === 'string' && p.currency.length > 0, 'prices.json: currency is not a non-empty string');
  assert.ok(typeof p.last_updated === 'string' && !Number.isNaN(Date.parse(p.last_updated)),
    `prices.json: last_updated is not a parseable date (got ${JSON.stringify(p.last_updated)})`);
});

test('oil-price.json has the documented shape', () => {
  const o = load('oil-price.json');
  assert.ok(isObj(o), 'oil-price.json: root is not an object');
  assert.ok(Array.isArray(o.points), 'oil-price.json: points is not an array');
  for (const p of o.points) {
    assert.ok(typeof p.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(p.date), 'oil-price.json: bad date');
    assert.ok(isNum(p.close) && p.close > 0, 'oil-price.json: bad close');
  }
});

test('price-history.json is a non-empty history array', () => {
  const h = load('price-history.json');
  assert.ok(isObj(h), 'price-history.json: root is not an object');
  assert.ok(Array.isArray(h.history) && h.history.length > 0, 'price-history.json: history is not a non-empty array');
});

test('price-history.json entries have valid dates', () => {
  const { history } = load('price-history.json');
  history.forEach((e, i) => {
    assert.ok(isObj(e), `price-history.json: entry ${i} is not an object`);
    assert.ok(typeof e.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(e.date),
      `price-history.json: entry ${i} has bad date ${JSON.stringify(e.date)}`);
  });
});

test('price-history.json fuel values are numbers or null when present', () => {
  const { history } = load('price-history.json');
  history.forEach((e, i) => {
    for (const k of ['diesel', 'petrol_95', 'petrol_98']) {
      if (k in e) {
        assert.ok(isNumOrNull(e[k]), `price-history.json: entry ${i} (${e.date}) ${k} is ${JSON.stringify(e[k])}`);
      }
    }
  });
});

test('price-history.json stations map station to fuel to number', () => {
  const { history } = load('price-history.json');
  history.forEach((e, i) => {
    if (!('stations' in e)) return;
    assert.ok(isObj(e.stations), `price-history.json: entry ${i} (${e.date}) stations is not an object`);
    for (const [station, fuels] of Object.entries(e.stations)) {
      assert.ok(isObj(fuels), `price-history.json: entry ${i} (${e.date}) station ${station} is not an object`);
      for (const [fuel, v] of Object.entries(fuels)) {
        assert.ok(isNumOrNull(v),
          `price-history.json: entry ${i} (${e.date}) stations.${station}.${fuel} is ${JSON.stringify(v)}`);
      }
    }
  });
});
