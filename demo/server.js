// Two server-rendered pages, so every click is a real navigation between two documents.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { createServer } from 'node:http';
import { createRequire } from 'node:module';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const directory = fileURLToPath(new URL('.', import.meta.url));
const require = createRequire(import.meta.url);
const cli = join(dirname(require.resolve('@tailwindcss/cli/package.json')), 'dist/index.mjs');
const css = execFileSync(process.execPath, [cli, '-i', join(directory, 'app.css')], {
    stdio: ['ignore', 'pipe', 'pipe'],
});

const places = [
    { id: 1, name: 'North Lake', color: 'from-sky-400 to-indigo-600' },
    { id: 2, name: 'Red Canyon', color: 'from-amber-400 to-rose-600' },
    { id: 3, name: 'Pine Ridge', color: 'from-lime-400 to-emerald-700' },
];

function fill(template, values) {
    return template.replace(/\{\{(\w+)\}\}/g, (match, key) => values[key]);
}

function view(name) {
    return readFileSync(join(directory, `${name}.html`), 'utf8');
}

function render(path) {
    if (path === '/') {
        const card = view('card');

        return fill(view('list'), { cards: places.map((place) => fill(card, place)).join('') });
    }

    const place = places.find((candidate) => path === `/places/${candidate.id}`);

    return place ? fill(view('detail'), place) : null;
}

const port = Number(process.env.PORT ?? 4175);

createServer((request, response) => {
    if (request.url === '/app.css') {
        response.setHeader('content-type', 'text/css');
        response.end(css);
        return;
    }

    const html = render(request.url);
    response.writeHead(html ? 200 : 404, { 'content-type': 'text/html; charset=utf-8' });
    response.end(html ?? 'Not found');
}).listen(port, '127.0.0.1', () => console.log(`http://127.0.0.1:${port}`));
