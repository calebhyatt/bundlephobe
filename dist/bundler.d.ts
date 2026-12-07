export interface BundleResult {
    /** Size in bytes of the minified, production-mode bundle. */
    minSize: number;
    /** Size in bytes of that bundle after gzip. */
    gzipSize: number;
    /** Imports that could not be resolved and so are not counted in the size. */
    unresolved: string[];
}
/**
 * Bundles an installed package the way a browser app would consume it and measures the result.
 *
 * `installDir` must contain node_modules/<packageName> with its dependencies installed.
 * Peer dependencies are left external: the consuming app is expected to provide them.
 */
export declare function bundlePackage(installDir: string, packageName: string, peerDependencies?: string[]): Promise<BundleResult>;
//# sourceMappingURL=bundler.d.ts.map