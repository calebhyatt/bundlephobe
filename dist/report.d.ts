interface ScanResult {
    name: string;
    version: string;
    gzipSize: number;
    minSize: number;
}
export declare function formatReport(name: string, version: string, gzipSize: number, minSize: number): void;
export declare function formatTableReport(results: ScanResult[]): void;
export {};
//# sourceMappingURL=report.d.ts.map