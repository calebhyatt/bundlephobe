// Network test: measures real packages end to end (registry + npm install + bundle) and compares
// with the sizes bundlephobia.com reports for the same pinned versions. Run with
// `npm run test:accuracy`. Exact parity is not expected (Bundlephobia uses webpack + terser, this
// tool uses rolldown), so sizes must be within TOLERANCE of the reference.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { measurePackage } from '../dist/scanner.js';

const TOLERANCE = 0.15;

// [name, version, bundlephobia minified bytes, bundlephobia gzip bytes], retrieved 2026-12-07.
const REFERENCE = [
  ['react', '18.2.0', 6618, 2608],
  ['react-dom', '18.2.0', 132897, 42679],
  ['lodash', '4.17.21', 71032, 25788],
  ['dayjs', '1.11.10', 7122, 3035],
  ['nanoid', '5.0.7', 696, 460],
  ['axios', '1.6.0', 29538, 11706],
  ['zod', '3.22.4', 54304, 13132],
  ['@preact/signals-core', '1.5.1', 4440, 1616],
  ['react-router-dom', '6.20.0', 73694, 23290],
];

const within = (actual, expected) => Math.abs(actual - expected) / expected <= TOLERANCE;
const pct = (actual, expected) => `${(((actual - expected) / expected) * 100).toFixed(1)}%`;

for (const [name, version, min, gzip] of REFERENCE) {
  test(`${name}@${version} matches bundlephobia within ${TOLERANCE * 100}%`, { timeout: 180_000 }, async (t) => {
    const r = await measurePackage(name, version);
    t.diagnostic(`min ${r.minSize} vs ${min} (${pct(r.minSize, min)}), gzip ${r.gzipSize} vs ${gzip} (${pct(r.gzipSize, gzip)})`);
    assert.equal(r.version, version);
    assert.ok(within(r.minSize, min), `minified ${r.minSize} vs ${min} (${pct(r.minSize, min)})`);
    assert.ok(within(r.gzipSize, gzip), `gzip ${r.gzipSize} vs ${gzip} (${pct(r.gzipSize, gzip)})`);
  });
}

test('semver ranges resolve to a concrete version', { timeout: 180_000 }, async () => {
  const r = await measurePackage('nanoid', '~5.0.0');
  assert.match(r.version, /^5\.0\.\d+$/);
});
