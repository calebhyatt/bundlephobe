import { readFileSync } from 'fs';
import { resolve } from 'path';
import { parsePackageString, getPackageMetadata, installPackage } from './npm.js';
import { bundlePackage } from './bundler.js';
import { formatReport, formatTableReport, type ScanResult } from './report.js';

const DEFAULT_CONCURRENCY = 4;

type Logger = (message: string) => void;

/** Resolves, installs, bundles and measures one package. `spec` is a version, range or tag. */
export async function measurePackage(
  name: string,
  spec?: string,
  log: Logger = () => {}
): Promise<ScanResult> {
  log(`Resolving ${name}@${spec ?? 'latest'}...`);
  const metadata = await getPackageMetadata(name, spec);

  log(`Installing ${metadata.name}@${metadata.version}...`);
  const { dir, cleanup } = await installPackage(metadata.name, metadata.version);

  try {
    log(`Bundling ${metadata.name}@${metadata.version}...`);
    const bundle = await bundlePackage(dir, metadata.name, metadata.peerDependencies);
    return { name: metadata.name, version: metadata.version, ...bundle };
  } finally {
    cleanup();
  }
}

export async function scanPackage(packageString: string): Promise<ScanResult> {
  const { name, version } = parsePackageString(packageString);
  const result = await measurePackage(name, version, console.log);
  console.log('\n' + formatReport(result));
  return result;
}

/** Runs `worker` over `items` with at most `limit` in flight, preserving result order. */
async function mapWithConcurrency<T, R>(
  items: T[],
  limit: number,
  worker: (item: T, index: number) => Promise<R>
): Promise<R[]> {
  const results = new Array<R>(items.length);
  let next = 0;
  const runners = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await worker(items[i], i);
    }
  });
  await Promise.all(runners);
  return results;
}

interface Manifest {
  dependencies?: Record<string, string>;
  devDependencies?: Record<string, string>;
}

/** The [name, spec] pairs to scan. A name listed in both keeps its `dependencies` spec. */
export function collectDependencies(
  manifest: Manifest,
  includeDevDeps = false
): Array<[string, string]> {
  return Object.entries({
    ...(includeDevDeps ? manifest.devDependencies : {}),
    ...manifest.dependencies,
  });
}

export async function scanPackageJson(
  filePath: string,
  { scanDevDeps = false, concurrency = DEFAULT_CONCURRENCY } = {}
): Promise<ScanResult[]> {
  const fullPath = resolve(filePath);
  const packageJson = JSON.parse(readFileSync(fullPath, 'utf-8'));

  const packages = collectDependencies(packageJson, scanDevDeps);

  if (packages.length === 0) {
    const skippedDevDeps = !scanDevDeps && collectDependencies(packageJson, true).length > 0;
    console.log(
      `No dependencies found.${skippedDevDeps ? ' Use --scanDevDeps to scan devDependencies.' : ''}`
    );
    return [];
  }

  console.log(`Found ${packages.length} packages to scan.\n`);

  let done = 0;
  const outcomes = await mapWithConcurrency(packages, concurrency, async ([name, spec]) => {
    try {
      const result = await measurePackage(name, spec);
      console.log(`[${++done}/${packages.length}] ✓ ${name}@${result.version}`);
      return result;
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      console.warn(`[${++done}/${packages.length}] ⚠️  Skipped ${name}: ${message}`);
      return null;
    }
  });

  const results = outcomes.filter((r): r is ScanResult => r !== null);
  console.log('\n' + formatTableReport(results));
  return results;
}
