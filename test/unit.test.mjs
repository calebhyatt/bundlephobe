// Offline tests. Run with `npm test` (builds first).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, mkdirSync, writeFileSync, rmSync, readdirSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, dirname } from 'node:path';

import {
  parsePackageString,
  resolveVersion,
  isRegistrySpec,
  isValidPackageName,
} from '../dist/npm.js';
import { bundlePackage } from '../dist/bundler.js';
import { collectDependencies } from '../dist/scanner.js';
import { formatBytes, formatReport, formatTableReport } from '../dist/report.js';

test('parsePackageString handles plain, versioned and scoped names', () => {
  assert.deepEqual(parsePackageString('react'), { name: 'react', version: undefined });
  assert.deepEqual(parsePackageString('react@18.2.0'), { name: 'react', version: '18.2.0' });
  assert.deepEqual(parsePackageString('@scope/pkg'), { name: '@scope/pkg', version: undefined });
  assert.deepEqual(parsePackageString('@scope/pkg@^1.2'), { name: '@scope/pkg', version: '^1.2' });
  assert.deepEqual(parsePackageString('react@'), { name: 'react', version: undefined });
});

test('resolveVersion handles tags, exact versions and ranges', () => {
  const packument = {
    name: 'x',
    'dist-tags': { latest: '2.1.0', next: '3.0.0-beta.1' },
    versions: Object.fromEntries(
      ['1.0.0', '1.4.2', '2.0.0', '2.1.0', '2.2.0-rc.1', '3.0.0-beta.1'].map((v) => [v, {}])
    ),
  };
  assert.equal(resolveVersion(packument), '2.1.0');
  assert.equal(resolveVersion(packument, 'latest'), '2.1.0');
  assert.equal(resolveVersion(packument, 'next'), '3.0.0-beta.1');
  assert.equal(resolveVersion(packument, '1.0.0'), '1.0.0');
  assert.equal(resolveVersion(packument, '^1.0.0'), '1.4.2');
  assert.equal(resolveVersion(packument, '~1.0.0'), '1.0.0');
  assert.equal(resolveVersion(packument, '>=1 <3'), '2.1.0'); // prefers latest when it satisfies
  assert.equal(resolveVersion(packument, '*'), '2.1.0');
  assert.equal(resolveVersion(packument, '^5.0.0'), undefined);
  assert.equal(resolveVersion(packument, 'nonsense tag'), undefined);
});

test('isRegistrySpec rejects non-registry dependency specs', () => {
  for (const spec of ['1.2.3', '^1.0.0', '>=1 <2', '1.x || 2.x', 'latest', '*', '']) {
    assert.equal(isRegistrySpec(spec), true, spec);
  }
  for (const spec of [
    'github:user/repo',
    'user/repo',
    'file:../lib',
    'workspace:*',
    'npm:other@1.0.0',
    'link:../x',
    'https://example.com/x.tgz',
    'git+ssh://git@github.com/u/r.git',
    './local',
    '../local',
  ]) {
    assert.equal(isRegistrySpec(spec), false, spec);
  }
});

test('isValidPackageName accepts npm names and rejects shell-hostile ones', () => {
  for (const n of ['react', '@types/node', 'lodash.debounce', 'a-b_c~d']) assert.ok(isValidPackageName(n), n);
  for (const n of ['', 'a b', 'x;rm -rf /', '$(id)', '@scope', '.hidden', 'a/b/c']) {
    assert.ok(!isValidPackageName(n), n);
  }
});

test('collectDependencies skips devDependencies unless asked', () => {
  const manifest = {
    dependencies: { a: '1.0.0', both: '2.0.0' },
    devDependencies: { b: '1.0.0', both: '3.0.0' },
  };
  assert.deepEqual(Object.fromEntries(collectDependencies(manifest)), { a: '1.0.0', both: '2.0.0' });
  assert.deepEqual(Object.fromEntries(collectDependencies(manifest, true)), {
    a: '1.0.0',
    b: '1.0.0',
    both: '2.0.0',
  });
  assert.deepEqual(collectDependencies({ devDependencies: { b: '1.0.0' } }), []);
});

test('formatBytes uses SI units', () => {
  assert.equal(formatBytes(0), '0 B');
  assert.equal(formatBytes(999), '999 B');
  assert.equal(formatBytes(1000), '1.00 kB');
  assert.equal(formatBytes(71032), '71.03 kB');
  assert.equal(formatBytes(2_500_000), '2.50 MB');
});

const lineWidths = (s) => s.trimEnd().split('\n').filter((l) => /^[╔║╠╟╚]/.test(l)).map((l) => [...l].length);

test('formatReport handles long names and every box line has the same width', () => {
  const out = formatReport({
    name: '@typescript-eslint/typescript-estree-with-a-very-long-name',
    version: '6.21.0-alpha.123',
    minSize: 123456789,
    gzipSize: 1,
  });
  const widths = lineWidths(out);
  assert.equal(widths.length, 6);
  assert.equal(new Set(widths).size, 1, out);
});

test('formatTableReport aligns all rows, sorts by gzip size and totals', () => {
  const out = formatTableReport([
    { name: 'small', version: '1.0.0', minSize: 100, gzipSize: 50 },
    { name: '@a-really-long-scope/with-a-long-package-name', version: '10.20.30-beta.4', minSize: 5_000_000, gzipSize: 900_000 },
    { name: 'mid', version: '2.0.0', minSize: 5000, gzipSize: 2000, unresolved: ['fs'] },
  ]);
  const widths = lineWidths(out);
  assert.equal(new Set(widths).size, 1, out);
  const rows = out.split('\n');
  assert.ok(rows.findIndex((r) => r.includes('@a-really')) < rows.findIndex((r) => r.includes('small')));
  assert.match(out, /TOTAL \(3 packages\).*5\.01 MB.*902\.05 kB/);
  assert.match(out, /mid: fs/);
  assert.equal(formatTableReport([]), 'No results to display.');
});

/** Writes a fake installed package tree: { 'path/in/dir': contents }. */
function fixture(files) {
  const dir = mkdtempSync(join(tmpdir(), 'bp-test-'));
  for (const [path, contents] of Object.entries(files)) {
    mkdirSync(dirname(join(dir, path)), { recursive: true });
    writeFileSync(join(dir, path), typeof contents === 'string' ? contents : JSON.stringify(contents));
  }
  return dir;
}

test('bundlePackage: resolves nested exports, minifies, uses production mode, keeps peers out', async (t) => {
  const marker = 'x'.repeat(4000);
  const dir = fixture({
    'node_modules/fake/package.json': {
      name: 'fake',
      main: './wrong-main.js',
      exports: { '.': { types: './index.d.ts', import: { default: './esm/index.js' }, require: './cjs/index.js' } },
    },
    'node_modules/fake/wrong-main.js': `export const wrong = ${JSON.stringify(marker)};`,
    'node_modules/fake/esm/index.js': `
      import { helper } from 'fake-dep';
      import { useState } from 'fake-peer';
      export function   longFunctionNameThatIsExported ( argumentNumberOne ) {
        if (process.env.NODE_ENV !== 'production') {
          console.warn('DEV ONLY ${marker}');
        }
        return helper(argumentNumberOne) + useState;
      }
      export const lazy = () => import('./lazy.js');
    `,
    'node_modules/fake/esm/lazy.js': `export const lazyValue = 'LAZY_CHUNK_CONTENT';`,
    'node_modules/fake-dep/package.json': { name: 'fake-dep', module: 'index.mjs', main: 'index.cjs' },
    'node_modules/fake-dep/index.mjs': `export const helper = (x) => 'DEP_CONTENT' + x;`,
    'node_modules/fake-dep/index.cjs': `exports.helper = (x) => 'CJS_DEP' + x;`,
  });
  t.after(() => rmSync(dir, { recursive: true, force: true }));
  const cwdBefore = readdirSync(process.cwd());

  const result = await bundlePackage(dir, 'fake', ['fake-peer']);

  // Correct entry (exports -> import condition), dev branch removed, dependency included.
  assert.ok(result.minSize < 1000, `expected small minified bundle, got ${result.minSize}`);
  assert.ok(result.gzipSize > 0 && result.gzipSize < result.minSize + 50);
  assert.deepEqual(result.unresolved, []); // peer is external, not "unresolved"
  assert.deepEqual(readdirSync(process.cwd()), cwdBefore, 'bundling must not write to cwd');
});

test('bundlePackage: dynamic imports and dependencies are counted', async (t) => {
  const big = 'y'.repeat(3000);
  const dir = fixture({
    'node_modules/fake/package.json': { name: 'fake', module: 'index.js' },
    'node_modules/fake/index.js': `import { d } from 'fake-dep'; export const f = () => import('./lazy.js'); export { d };`,
    'node_modules/fake/lazy.js': `export const lazyValue = ${JSON.stringify(big)};`,
    'node_modules/fake-dep/package.json': { name: 'fake-dep', main: 'index.js' },
    'node_modules/fake-dep/index.js': `exports.d = ${JSON.stringify(big.replace(/y/g, 'z'))};`,
  });
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const result = await bundlePackage(dir, 'fake');
  assert.ok(result.minSize > 6000, `lazy chunk + dependency should be counted, got ${result.minSize}`);
});

test('bundlePackage: reports unresolved imports and rejects packages with no JS entry', async (t) => {
  const dir = fixture({
    'node_modules/fake/package.json': { name: 'fake', main: 'index.js' },
    'node_modules/fake/index.js': `import 'missing-dep'; export const a = 1;`,
    'node_modules/types-only/package.json': { name: 'types-only', types: 'index.d.ts' },
    'node_modules/types-only/index.d.ts': `export declare const a: number;`,
  });
  t.after(() => rmSync(dir, { recursive: true, force: true }));

  const result = await bundlePackage(dir, 'fake');
  assert.deepEqual(result.unresolved, ['missing-dep']);
  await assert.rejects(bundlePackage(dir, 'types-only'), /no JavaScript entry point/);
});
