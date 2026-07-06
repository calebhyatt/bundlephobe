export function formatReport(name, version, gzipSize, minSize) {
    const gzipKb = (gzipSize / 1024).toFixed(2);
    const minKb = (minSize / 1024).toFixed(2);
    console.log(`
╔════════════════════════════════════════╗
║ ${padCenter(`${name}@${version}`, 40)} ║
╠════════════════════════════════════════╣
║ Minified:  ${padRight(`${minKb} KB`, 30)} ║
║ Gzipped:   ${padRight(`${gzipKb} KB`, 30)} ║
╚════════════════════════════════════════╝
  `);
}
export function formatTableReport(results) {
    if (results.length === 0) {
        console.log('No results to display.');
        return;
    }
    // Sort by gzipSize descending
    const sorted = [...results].sort((a, b) => b.gzipSize - a.gzipSize);
    console.log('╔════════════════════════════════════════════════════════════════╗');
    console.log('║ Package                  Version       Minified    Gzipped      ║');
    console.log('╠════════════════════════════════════════════════════════════════╣');
    const totalGzip = sorted.reduce((sum, r) => sum + r.gzipSize, 0);
    const totalMin = sorted.reduce((sum, r) => sum + r.minSize, 0);
    for (const result of sorted) {
        const gzipKb = (result.gzipSize / 1024).toFixed(2);
        const minKb = (result.minSize / 1024).toFixed(2);
        const nameCol = padRight(result.name, 24);
        const versionCol = padRight(result.version, 13);
        const minCol = padRight(`${minKb} KB`, 11);
        const gzipCol = padRight(`${gzipKb} KB`, 13);
        console.log(`║ ${nameCol} ${versionCol} ${minCol} ${gzipCol} ║`);
    }
    console.log('╠════════════════════════════════════════════════════════════════╣');
    const totalGzipKb = (totalGzip / 1024).toFixed(2);
    const totalMinKb = (totalMin / 1024).toFixed(2);
    const totalRow = `TOTAL (${results.length} packages)`;
    const nameCol = padRight(totalRow, 24);
    const minCol = padRight(`${totalMinKb} KB`, 11);
    const gzipCol = padRight(`${totalGzipKb} KB`, 13);
    console.log(`║ ${nameCol}${' '.repeat(13)} ${minCol} ${gzipCol} ║`);
    console.log('╚════════════════════════════════════════════════════════════════╝\n');
}
function padRight(str, length) {
    return str + ' '.repeat(Math.max(0, length - str.length));
}
function padCenter(str, length) {
    const totalPad = length - str.length;
    const padLeft = Math.floor(totalPad / 2);
    const padRight = totalPad - padLeft;
    return ' '.repeat(padLeft) + str + ' '.repeat(padRight);
}
//# sourceMappingURL=report.js.map