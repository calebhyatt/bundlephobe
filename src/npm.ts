import { createWriteStream, mkdirSync } from 'fs';
import { tmpdir } from 'os';
import { join } from 'path';
import { pipeline } from 'stream/promises';
import { createReadStream } from 'fs';
import { createGunzip } from 'zlib';
import { extract } from 'tar';

const NPM_REGISTRY = 'https://registry.npmjs.org';

interface PackageMetadata {
  name: string;
  version: string;
  main?: string;
}

export function parsePackageString(
  packageString: string
): { name: string; version: string | undefined } {
  const lastAtIndex = packageString.lastIndexOf('@');

  if (lastAtIndex <= 0) {
    return { name: packageString, version: undefined };
  }

  const name = packageString.substring(0, lastAtIndex);
  const version = packageString.substring(lastAtIndex + 1);

  return { name, version: version || undefined };
}

export async function getPackageMetadata(
  name: string,
  version?: string
): Promise<PackageMetadata> {
  const encodedName = encodeURIComponent(name);
  const url = `${NPM_REGISTRY}/${encodedName}${version ? `/${version}` : ''}`;

  const response = await fetch(url);

  if (!response.ok) {
    if (response.status === 404) {
      throw new Error(`Package ${name}@${version || 'latest'} not found`);
    }
    throw new Error(`Failed to fetch metadata: ${response.status}`);
  }

  const data = (await response.json()) as any;

  // If version was not specified, get the latest
  if (!version) {
    const latestVersion = data['dist-tags']?.latest;
    if (!latestVersion) {
      throw new Error(`No version found for ${name}`);
    }
    return {
      name: data.name,
      version: latestVersion,
      main: data.versions?.[latestVersion]?.main,
    };
  }

  return {
    name: data.name,
    version: data.version,
    main: data.main,
  };
}

export async function downloadPackage(name: string, version: string): Promise<string> {
  const encodedName = encodeURIComponent(name);
  const url = `${NPM_REGISTRY}/${encodedName}/-/${name}-${version}.tgz`;

  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Failed to download package: ${response.status}`);
  }

  const tempDir = join(tmpdir(), `bp-${name}-${Date.now()}`);
  mkdirSync(tempDir, { recursive: true });

  const tarPath = join(tempDir, 'package.tgz');

  // Download tar.gz
  await pipeline(
    response.body as any,
    createWriteStream(tarPath)
  );

  // Extract
  await pipeline(
    createReadStream(tarPath),
    createGunzip(),
    extract({ cwd: tempDir })
  );

  return join(tempDir, 'package');
}