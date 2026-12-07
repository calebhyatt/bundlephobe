#!/usr/bin/env node
import { parseArgs } from 'util';
import { scanPackage, scanPackageJson } from './scanner.js';
function printUsage() {
    console.log(`
  Usage: bp <command>

  Commands:
    bp <package>[@version|@range|@tag]   Scan a single npm package
    bp <path/to/package.json>            Scan the dependencies in package.json

  Options:
    --scanDevDeps                        Also scan devDependencies (package.json only)
    -h, --help                           Show this help

  Examples:
    bp react
    bp react@18.2.0
    bp @preact/signals-core@^1.5.0
    bp ./package.json
    bp ../my-project/package.json --scanDevDeps
  `);
}
async function main() {
    try {
        // Throws on unknown options, so a mistyped flag is reported instead of ignored.
        const { values, positionals } = parseArgs({
            allowPositionals: true,
            options: {
                scanDevDeps: { type: 'boolean', default: false },
                help: { type: 'boolean', short: 'h', default: false },
            },
        });
        const [input] = positionals;
        if (values.help || !input) {
            printUsage();
            return values.help ? 0 : 1;
        }
        if (input.endsWith('package.json')) {
            console.log(`\n📦 Scanning package.json: ${input}\n`);
            await scanPackageJson(input, { scanDevDeps: values.scanDevDeps });
        }
        else {
            if (values.scanDevDeps) {
                throw new Error('--scanDevDeps only applies when scanning a package.json');
            }
            console.log(`\n📦 Scanning package: ${input}\n`);
            await scanPackage(input);
        }
        return 0;
    }
    catch (error) {
        console.error('❌ Error:', error instanceof Error ? error.message : String(error));
        return 1;
    }
}
main().then((code) => {
    process.exitCode = code;
});
//# sourceMappingURL=cli.js.map