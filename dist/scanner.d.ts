import { type ScanResult } from './report.js';
type Logger = (message: string) => void;
/** Resolves, installs, bundles and measures one package. `spec` is a version, range or tag. */
export declare function measurePackage(name: string, spec?: string, log?: Logger): Promise<ScanResult>;
export declare function scanPackage(packageString: string): Promise<ScanResult>;
interface Manifest {
    dependencies?: Record<string, string>;
    devDependencies?: Record<string, string>;
}
/** The [name, spec] pairs to scan. A name listed in both keeps its `dependencies` spec. */
export declare function collectDependencies(manifest: Manifest, includeDevDeps?: boolean): Array<[string, string]>;
export declare function scanPackageJson(filePath: string, { scanDevDeps, concurrency }?: {
    scanDevDeps?: boolean | undefined;
    concurrency?: number | undefined;
}): Promise<ScanResult[]>;
export {};
//# sourceMappingURL=scanner.d.ts.map