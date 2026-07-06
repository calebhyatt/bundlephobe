#!/usr/bin/env node
import { scanPackage, scanPackageJson } from './scanner.js';
async function main() {
    const args = process.argv.slice(2);
    if (args.length === 0) {
        printUsage();
        process.exit(1);
    }
    const input = args[0];
    try {
        if (input.endsWith('package.json')) {
            console.log(`\n📦 Scanning package.json: ${input}\n`);
            await scanPackageJson(input);
        }
        else {
            console.log(`\n📦 Scanning package: ${input}\n`);
            await scanPackage(input);
        }
    }
    catch (error) {
        console.error('❌ Error:', error instanceof Error ? error.message : String(error));
        process.exit(1);
    }
}
function printUsage() {
    console.log(`
    Usage: bp <command>

    Commands:
      bp <package>[@version]        Scan a single npm package
      bp <path/to/package.json>     Scan all dependencies in package.json

    Examples:
      bp react
      bp react@18.2.0
      bp ./package.json
      bp ../my-project/package.json
    `);
}
main();
//# sourceMappingURL=cli.js.map