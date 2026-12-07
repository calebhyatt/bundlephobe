export interface ScanResult {
    name: string;
    version: string;
    gzipSize: number;
    minSize: number;
    unresolved?: string[];
}
/** Formats a byte count using SI units (1 kB = 1000 B), as bundlers and npm do. */
export declare function formatBytes(bytes: number): string;
type Align = 'left' | 'right' | 'center';
/**
 * Renders a box-drawn table whose column widths fit the content. Rows are arrays of cells; a
 * null row draws a separator.
 */
export declare function renderTable(header: string[], rows: Array<string[] | null>, align?: Align[]): string;
export declare function formatReport(result: ScanResult): string;
export declare function formatTableReport(results: ScanResult[]): string;
export {};
//# sourceMappingURL=report.d.ts.map