export interface ResolvedPackage {
    name: string;
    version: string;
    peerDependencies: string[];
}
interface Packument {
    name: string;
    'dist-tags'?: Record<string, string>;
    versions?: Record<string, {
        peerDependencies?: Record<string, string>;
        peerDependenciesMeta?: Record<string, {
            optional?: boolean;
        }>;
    }>;
}
export declare function parsePackageString(packageString: string): {
    name: string;
    version: string | undefined;
};
export declare function isValidPackageName(name: string): boolean;
/**
 * Picks the concrete version a spec refers to: a dist-tag ("latest", "next"), an exact
 * version, or a semver range ("^1.2.0"). Returns undefined if nothing matches.
 */
export declare function resolveVersion(packument: Packument, spec?: string): string | undefined;
/** Specs that point somewhere other than the npm registry (git, files, workspaces, aliases, URLs). */
export declare function isRegistrySpec(spec: string): boolean;
export declare function getPackageMetadata(name: string, spec?: string): Promise<ResolvedPackage>;
/**
 * Installs the package together with its dependencies (but not peer dependencies, which the
 * consumer is expected to provide) into a fresh temp directory. Install scripts are not run.
 * The caller must call the returned cleanup function.
 */
export declare function installPackage(name: string, version: string): Promise<{
    dir: string;
    cleanup: () => void;
}>;
export {};
//# sourceMappingURL=npm.d.ts.map