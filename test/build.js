// Builds CSS the way a user does: the official CLI, with the package installed in node_modules.
import { execFileSync } from 'node:child_process';
import { cpSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const require = createRequire(import.meta.url);
const cli = join(dirname(require.resolve('@tailwindcss/cli/package.json')), 'dist/index.mjs');

export function build(markup, { prefix, navigation = false, plugin = true } = {}) {
    mkdirSync(join(root, '.test-build'), { recursive: true });
    const directory = mkdtempSync(join(root, '.test-build/app-'));
    const installed = join(directory, 'node_modules/tailwindcss-vt');

    for (const file of ['package.json', 'index.css', 'navigation.css', 'plugin.js']) {
        cpSync(join(root, file), join(installed, file));
    }

    const lines = [
        `@import 'tailwindcss' source(none)${prefix ? ` prefix(${prefix})` : ''};`,
        plugin ? `@import 'tailwindcss-vt';` : '',
        navigation ? `@import 'tailwindcss-vt/navigation.css';` : '',
        `@source './markup.html';`,
    ];
    writeFileSync(join(directory, 'app.css'), lines.join('\n'));
    writeFileSync(join(directory, 'markup.html'), markup);
    execFileSync(process.execPath, [cli, '-i', 'app.css', '-o', 'out.css'], { cwd: directory, stdio: 'pipe' });

    const css = readFileSync(join(directory, 'out.css'), 'utf8');
    rmSync(directory, { recursive: true, force: true });

    return css;
}
