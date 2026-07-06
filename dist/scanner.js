import { readFileSync } from 'fs';
import { resolve } from 'path';
import { parsePackageString, downloadPackage, getPackageMetadata } from './npm.js';
import { bundlePackage } from './bundler.js';
import { formatReport, formatTableReport } from './report.js';
export async function scanPackage(packageString) {
    const { name, version } = parsePackageString(packageString);
    console.log(`Fetching metadata for ${name}...`);
    const metadata = await getPackageMetadata(name, version);
    console.log(`Downloading ${name}@${metadata.version}...`);
    const tempDir = await downloadPackage(name, metadata.version);
    console.log(`Bundling ${name}@${metadata.version}...`);
    const { gzipSize, minSize } = await bundlePackage(tempDir, name);
    formatReport(name, metadata.version, gzipSize, minSize);
}
export async function scanPackageJson(filePath) {
    const fullPath = resolve(filePath);
    const packageJson = JSON.parse(readFileSync(fullPath, 'utf-8'));
    const dependencies = {
        ...packageJson.dependencies,
        ...packageJson.devDependencies,
    };
    const packages = Object.entries(dependencies).map(([name, version]) => ({
        name,
        version,
    }));
    if (packages.length === 0) {
        console.log('No dependencies found.');
        return;
    }
    console.log(`Found ${packages.length} packages to scan.\n`);
    const results = [];
    for (let i = 0; i < packages.length; i++) {
        const pkg = packages[i];
        console.log(`[${i + 1}/${packages.length}] Scanning ${pkg.name}...`);
        try {
            const metadata = await getPackageMetadata(pkg.name, pkg.version);
            const tempDir = await downloadPackage(pkg.name, metadata.version);
            const { gzipSize, minSize } = await bundlePackage(tempDir, pkg.name);
            results.push({
                name: pkg.name,
                version: metadata.version,
                gzipSize,
                minSize,
            });
        }
        catch (error) {
            console.warn(`  ⚠️  Skipped: ${error instanceof Error ? error.message : String(error)}`);
        }
    }
    console.log('\n');
    formatTableReport(results);
}
//# sourceMappingURL=scanner.js.map