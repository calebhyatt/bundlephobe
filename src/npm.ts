import { execFile } from 'child_process';
import { mkdtempSync, rmSync, writeFileSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { promisify } from 'util';
import semver from 'semver';

const execFileAsync = promisify(execFile);

const NPM_REGISTRY = 'https://registry.npmjs.org';

// Abbreviated packument: a fraction of the size of the full document, and has everything we need.
const ABBREVIATED_METADATA = 'application/vnd.npm.install-v1+json; q=1.0, application/json; q=0.8';

// npm's own rules: optional @scope/, lowercase-ish URL-safe characters, no leading dot/underscore.
const PACKAGE_NAME_RE = /^(?:@[a-z0-9-*~][a-z0-9-*._~]*\/)?[a-z0-9-~][a-z0-9-._~]*$/i;

export interface ResolvedPackage {
  name: string;
  version: string;
  peerDependencies: string[];
}

interface Packument {
  name: string;
  'dist-tags'?: Record<string, string>;
  versions?: Record<
    string,
    {
      peerDependencies?: Record<string, string>;
      peerDependenciesMeta?: Record<string, { optional?: boolean }>;
    }
  >;
}

export function parsePackageString(
  packageString: string
): { name: string; version: string | undefined } {
  const lastAtIndex = packageString.lastIndexOf('@');

  // An "@" at index 0 is the scope marker, not a version separator.
  if (lastAtIndex <= 0) {
    return { name: packageString, version: undefined };
  }

  const name = packageString.substring(0, lastAtIndex);
  const version = packageString.substring(lastAtIndex + 1);

  return { name, version: version || undefined };
}

export function isValidPackageName(name: string): boolean {
  return name.length <= 214 && PACKAGE_NAME_RE.test(name);
}

/**
 * Picks the concrete version a spec refers to: a dist-tag ("latest", "next"), an exact
 * version, or a semver range ("^1.2.0"). Returns undefined if nothing matches.
 */
export function resolveVersion(packument: Packument, spec = 'latest'): string | undefined {
  const tags = packument['dist-tags'] ?? {};
  const versions = Object.keys(packument.versions ?? {});

  if (tags[spec]) return tags[spec];
  if (versions.includes(spec)) return spec;

  const range = semver.validRange(spec);
  if (!range) return undefined;

  // Prefer the "latest" tag when it satisfies the range, like npm does.
  if (tags.latest && semver.satisfies(tags.latest, range)) return tags.latest;
  return semver.maxSatisfying(versions, range) ?? undefined;
}

/** Specs that point somewhere other than the npm registry (git, files, workspaces, aliases, URLs). */
export function isRegistrySpec(spec: string): boolean {
  return !/^(?:[a-z+]+:|\.{0,2}\/|~\/|[^@\s]+\/[^@\s]+$)/i.test(spec.trim());
}

export async function getPackageMetadata(name: string, spec?: string): Promise<ResolvedPackage> {
  if (!isValidPackageName(name)) {
    throw new Error(`Invalid package name: ${name}`);
  }
  if (spec && !isRegistrySpec(spec)) {
    throw new Error(`Unsupported version spec "${spec}" (only registry versions, ranges and tags)`);
  }

  // Scoped names keep their "@" but the "/" must be encoded: @scope%2Fname
  const url = `${NPM_REGISTRY}/${name.replace('/', '%2F')}`;
  const response = await fetch(url, { headers: { Accept: ABBREVIATED_METADATA } });

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`Package ${name} not found`);
    }
    throw new Error(`Failed to fetch metadata for ${name}: HTTP ${response.status}`);
  }

  const packument = (await response.json()) as Packument;
  const version = resolveVersion(packument, spec);

  if (!version) {
    throw new Error(`No version of ${name} matches "${spec ?? 'latest'}"`);
  }

  // Optional peers are sometimes declared only in peerDependenciesMeta.
  const manifest = packument.versions?.[version];
  const peers = new Set([
    ...Object.keys(manifest?.peerDependencies ?? {}),
    ...Object.keys(manifest?.peerDependenciesMeta ?? {}),
  ]);

  return { name: packument.name, version, peerDependencies: [...peers] };
}

/**
 * Installs the package together with its dependencies (but not peer dependencies, which the
 * consumer is expected to provide) into a fresh temp directory. Install scripts are not run.
 * The caller must call the returned cleanup function.
 */
export async function installPackage(
  name: string,
  version: string
): Promise<{ dir: string; cleanup: () => void }> {
  if (!isValidPackageName(name) || !semver.valid(version)) {
    throw new Error(`Refusing to install ${name}@${version}`);
  }

  const dir = mkdtempSync(join(tmpdir(), 'bp-'));
  const cleanup = () => rmSync(dir, { recursive: true, force: true });

  try {
    writeFileSync(join(dir, 'package.json'), JSON.stringify({ name: 'bp-sandbox', private: true }));

    const args = [
      'install',
      `${name}@${version}`,
      '--ignore-scripts',
      '--omit=peer',
      '--no-audit',
      '--no-fund',
      '--no-package-lock',
      '--loglevel=error',
    ];
    // npm is a .cmd shim on Windows, which can only be started through a shell. The name and
    // version were validated above, so they contain no shell metacharacters.
    const isWindows = process.platform === 'win32';
    await execFileAsync(isWindows ? 'npm.cmd' : 'npm', args, {
      cwd: dir,
      shell: isWindows,
      maxBuffer: 16 * 1024 * 1024,
    });

    return { dir, cleanup };
  } catch (error) {
    cleanup();
    const stderr = (error as { stderr?: string }).stderr?.trim();
    throw new Error(`npm install failed for ${name}@${version}${stderr ? `: ${stderr}` : ''}`);
  }
}
