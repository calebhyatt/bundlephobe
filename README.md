# bundlephobe

Find the cost of adding an npm package to your bundle, from the command line, like
[Bundlephobia](https://bundlephobia.com).

```sh
bp react                      # latest version
bp react@18.2.0               # exact version
bp @preact/signals-core@^1.5  # ranges and dist-tags work too
bp ./package.json             # a project's dependencies
bp ./package.json --scanDevDeps  # dependencies and devDependencies
```

## How sizes are measured

For each package, `bp`:

1. Resolves the version (exact, range or dist-tag) against the npm registry.
2. Runs `npm install --ignore-scripts` into a temporary directory so the package's own
   dependencies are counted. Peer dependencies (including optional ones) are left out: the
   consuming app provides them.
3. Bundles `import * as pkg from '<name>'` with [rolldown](https://rolldown.rs) for the browser,
   so the entry is picked from `exports` conditions, then `browser`, `module` and `main`.
   `process.env.NODE_ENV` is set to `"production"` and the output is minified. Dynamic imports are
   inlined so they are counted.
4. Reports the minified size and the gzip (level 9) size, in SI units (1 kB = 1000 bytes).

Imports that cannot be resolved (for example Node built-ins such as `fs`) are listed under the
report, because they are not included in the size. Packages with no JavaScript entry, such as
`@types/*`, are skipped. Nothing is written to the current directory and the temporary directory
is removed afterwards.

Results are usually within a few percent of Bundlephobia, which uses webpack and terser rather
than rolldown. Small CommonJS packages come out up to about 10% larger because of the CommonJS
interop wrapper.

## Development

```sh
npm install
npm run build
npm test               # offline unit tests
npm run test:accuracy  # network: compares real packages with Bundlephobia's numbers
```

## Library use

```js
import { measurePackage } from 'bundlephobe';

const { version, minSize, gzipSize, unresolved } = await measurePackage('react', '^18');
```
