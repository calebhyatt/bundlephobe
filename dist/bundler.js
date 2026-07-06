import { build } from 'rolldown';
import { join } from 'path';
import { readFileSync, existsSync } from 'fs';
import { gzipSync } from 'zlib';
function getEntryPoint(packageDir) {
    const packageJsonPath = join(packageDir, 'package.json');
    if (!existsSync(packageJsonPath)) {
        throw new Error('package.json not found');
    }
    const packageJson = JSON.parse(readFileSync(packageJsonPath, 'utf-8'));
    const main = packageJson.main || packageJson.module || packageJson.exports;
    if (!main) {
        throw new Error('No entry point found in package.json');
    }
    // Handle exports field
    if (typeof main === 'object') {
        const entry = main['.']?.import || main['.']?.require || Object.values(main)[0];
        return join(packageDir, typeof entry === 'string' ? entry : 'index.js');
    }
    return join(packageDir, main);
}
export async function bundlePackage(packageDir, packageName) {
    try {
        const entryPoint = getEntryPoint(packageDir);
        const result = await build({
            input: {
                index: entryPoint,
            },
            output: {
                format: 'esm',
            },
            external: [],
        });
        const code = result.output[0].code;
        const minSize = Buffer.byteLength(code, 'utf-8');
        const gzipSize = gzipSync(code).length;
        return { minSize, gzipSize };
    }
    catch (error) {
        throw new Error(`Failed to bundle ${packageName}: ${error instanceof Error ? error.message : String(error)}`);
    }
}
//# sourceMappingURL=bundler.js.map