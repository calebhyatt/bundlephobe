interface PackageMetadata {
    name: string;
    version: string;
    main?: string;
}
export declare function parsePackageString(packageString: string): {
    name: string;
    version: string | undefined;
};
export declare function getPackageMetadata(name: string, version?: string): Promise<PackageMetadata>;
export declare function downloadPackage(name: string, version: string): Promise<string>;
export {};
//# sourceMappingURL=npm.d.ts.map