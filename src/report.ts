export interface ScanResult {
  name: string;
  version: string;
  gzipSize: number;
  minSize: number;
  unresolved?: string[];
}

/** Formats a byte count using SI units (1 kB = 1000 B), as bundlers and npm do. */
export function formatBytes(bytes: number): string {
  if (bytes < 1000) return `${bytes} B`;
  if (bytes < 1000 * 1000) return `${(bytes / 1000).toFixed(2)} kB`;
  return `${(bytes / (1000 * 1000)).toFixed(2)} MB`;
}

type Align = 'left' | 'right' | 'center';

function pad(str: string, width: number, align: Align = 'left'): string {
  const space = Math.max(0, width - str.length);
  if (align === 'right') return ' '.repeat(space) + str;
  if (align === 'center') {
    const left = Math.floor(space / 2);
    return ' '.repeat(left) + str + ' '.repeat(space - left);
  }
  return str + ' '.repeat(space);
}

/**
 * Renders a box-drawn table whose column widths fit the content. Rows are arrays of cells; a
 * null row draws a separator.
 */
export function renderTable(
  header: string[],
  rows: Array<string[] | null>,
  align: Align[] = []
): string {
  const widths = header.map((h, i) =>
    Math.max(h.length, ...rows.map((r) => (r ? (r[i] ?? '').length : 0)))
  );
  const line = (l: string, m: string, r: string) =>
    l + widths.map((w) => '═'.repeat(w + 2)).join(m) + r;
  const row = (cells: string[], forceAlign?: Align) =>
    '║' + widths.map((w, i) => ` ${pad(cells[i] ?? '', w, forceAlign ?? align[i])} `).join('│') + '║';

  return [
    line('╔', '╤', '╗'),
    row(header),
    line('╠', '╪', '╣'),
    ...rows.map((r) => (r ? row(r) : line('╟', '┼', '╢').replace(/═/g, '─'))),
    line('╚', '╧', '╝'),
  ].join('\n');
}

function unresolvedNote(results: ScanResult[]): string {
  const notes = results
    .filter((r) => r.unresolved?.length)
    .map((r) => `  ${r.name}: ${r.unresolved!.join(', ')}`);
  return notes.length
    ? `\n⚠️  Some imports could not be resolved and are not included in the size:\n${notes.join('\n')}\n`
    : '';
}

export function formatReport(result: ScanResult): string {
  const title = `${result.name}@${result.version}`;
  const rows = [
    ['Minified', formatBytes(result.minSize)],
    ['Gzipped', formatBytes(result.gzipSize)],
  ];
  const width = Math.max(title.length, ...rows.map(([k, v]) => k.length + v.length + 3));

  const top = `╔${'═'.repeat(width + 2)}╗`;
  const mid = `╠${'═'.repeat(width + 2)}╣`;
  const bottom = `╚${'═'.repeat(width + 2)}╝`;
  const body = rows.map(([k, v]) => `║ ${k}${pad(v, width - k.length, 'right')} ║`);

  return [top, `║ ${pad(title, width, 'center')} ║`, mid, ...body, bottom].join('\n') +
    '\n' + unresolvedNote([result]);
}

export function formatTableReport(results: ScanResult[]): string {
  if (results.length === 0) {
    return 'No results to display.';
  }

  const sorted = [...results].sort((a, b) => b.gzipSize - a.gzipSize);
  const totalMin = sorted.reduce((sum, r) => sum + r.minSize, 0);
  const totalGzip = sorted.reduce((sum, r) => sum + r.gzipSize, 0);

  const table = renderTable(
    ['Package', 'Version', 'Minified', 'Gzipped'],
    [
      ...sorted.map((r) => [r.name, r.version, formatBytes(r.minSize), formatBytes(r.gzipSize)]),
      null,
      [
        `TOTAL (${results.length} package${results.length === 1 ? '' : 's'})`,
        '',
        formatBytes(totalMin),
        formatBytes(totalGzip),
      ],
    ],
    ['left', 'left', 'right', 'right']
  );

  return table + '\n' + unresolvedNote(sorted);
}
