import { build } from 'rolldown';
import { writeFileSync } from 'fs';
import { join } from 'path';
import { gzipSync } from 'zlib';

export interface BundleResult {
  /** Size in bytes of the minified, production-mode bundle. */
  minSize: number;
  /** Size in bytes of that bundle after gzip. */
  gzipSize: number;
  /** Imports that could not be resolved and so are not counted in the size. */
  unresolved: string[];
}

const NO_ENTRY = (name: string) =>
  `${name} has no JavaScript entry point that a browser bundle can import`;

function escapeRegExp(s: string): string {
  return s.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
}

/**
 * Bundles an installed package the way a browser app would consume it and measures the result.
 *
 * `installDir` must contain node_modules/<packageName> with its dependencies installed.
 * Peer dependencies are left external: the consuming app is expected to provide them.
 */
export async function bundlePackage(
  installDir: string,
  packageName: string,
  peerDependencies: string[] = []
): Promise<BundleResult> {
  // Import the whole namespace so nothing is tree-shaken away. Resolving through a bare import
  // lets rolldown pick the entry the same way a real bundler would: exports conditions
  // (browser/import/default), then the browser, module and main fields.
  const entry = join(installDir, '__bp_entry.js');
  writeFileSync(entry, `export * as pkg from ${JSON.stringify(packageName)};\n`);

  const external = peerDependencies.map((p) => new RegExp(`^${escapeRegExp(p)}(?:/|$)`));
  const unresolved = new Set<string>();

  try {
    const result = await build({
      input: entry,
      cwd: installDir,
      platform: 'browser',
      external,
      write: false,
      transform: {
        define: { 'process.env.NODE_ENV': '"production"' },
      },
      onLog(level, log) {
        if (log.code === 'UNRESOLVED_IMPORT') {
          const match = /Could not resolve '([^']+)'/.exec(log.message);
          unresolved.add(match?.[1] ?? log.message.split('\n')[0]);
        }
        // Everything else (circular-dependency notices, eval warnings...) is noise for this tool.
      },
      output: {
        format: 'esm',
        minify: true,
        codeSplitting: false,
      },
    });

    // Rolldown treats an unresolvable import as external rather than failing, so a package
    // with no JS entry (e.g. @types/*) would otherwise "succeed" with a near-empty bundle.
    if (unresolved.has(packageName)) {
      throw new Error(NO_ENTRY(packageName));
    }

    // codeSplitting is off, but sum every chunk anyway so nothing can go uncounted.
    const code = result.output
      .filter((file) => file.type === 'chunk')
      .map((chunk) => chunk.code)
      .join('\n');

    return {
      minSize: Buffer.byteLength(code, 'utf-8'),
      gzipSize: gzipSync(code, { level: 9 }).length,
      unresolved: [...unresolved].sort(),
    };
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error);
    if (message === NO_ENTRY(packageName)) throw error;
    throw new Error(`Failed to bundle ${packageName}: ${message.split('\n')[0]}`);
  }
}
