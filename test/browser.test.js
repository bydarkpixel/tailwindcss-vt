import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { after, before, beforeEach, describe, test } from 'node:test';
import { build } from './build.js';
import { launch } from './browser.js';

// Slow enough that a transition cannot finish while the test looks at it.
const slow = 'vt-duration-[20s]';

const single = `<html class="vt-slide-up vt-duration-[20s] vt-new-[hero]:animate-[own_20s] vt-group-[custom]:[animation-duration:7s]">
<style>.box { width: 100px; height: 50px } .moved .box { margin-left: 200px } @keyframes own { from { opacity: 0 } }</style>
<div class="box vt-name-[card] vt-slide-left ${slow}" data-name="card"></div>
<div class="box vt-name-[hero] vt-scale ${slow}"></div>
<div class="box vt-name-[custom] vt-fade"></div>
<div class="box vt-name-(--id) vt-none" style="--id: item-7"></div>
<div class="box vt-name-[up] vt-slide-up vt-class-[mine] ${slow}"></div>
<div class="box vt-name-match-element vt-slide-right ${slow}"></div>
<div class="box vt-name-[plain] vt-slide-down vt-name-none"></div>
</html>`;

function page(body, script = '') {
    return `<!doctype html><link rel="stylesheet" href="/app.css"><script>${script}</script>${body}`;
}

// The new document records its own transition: pagereveal fires only before the first frame.
const reveal = `addEventListener('pagereveal', (event) => {
    window.revealed = event.viewTransition
        ? event.viewTransition.ready.then(() => document.documentElement.getAnimations({ subtree: true }).map(
            (animation) => [animation.effect.pseudoElement, animation.animationName]))
        : null;
});`;

const pages = {};
const stylesheets = {};
let server;
let browser;
let tab;
let origin;

before(async () => {
    const list = `<a id="open" href="/detail" class="vt-name-[title] vt-slide-left">Open</a>`;
    const detail = `<h1 class="vt-name-[title] vt-slide-left">Title</h1>`;
    stylesheets['/app.css'] = build(single);
    stylesheets['/cross.css'] = build(list + detail, { navigation: true });
    stylesheets['/plain.css'] = build(list + detail);
    pages['/'] = page(single);
    for (const [prefix, sheet] of [
        ['', 'cross.css'],
        ['/plain', 'plain.css'],
    ]) {
        pages[`${prefix}/list`] = page(list.replace('/detail', `${prefix}/detail`), reveal).replace('app.css', sheet);
        pages[`${prefix}/detail`] = page(detail, reveal).replace('app.css', sheet);
    }

    server = createServer((request, response) => {
        const css = stylesheets[request.url];
        response.setHeader('content-type', css ? 'text/css' : 'text/html');
        response.end(css ?? pages[request.url] ?? '');
    });
    await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve));
    origin = `http://127.0.0.1:${server.address().port}`;
    browser = await launch();
});

after(async () => {
    await browser?.close();
    server?.close();
});

beforeEach(async () => {
    await tab?.close();
    tab = await browser.newPage();
});

// Starts a transition that moves every box and returns what runs on each pseudo-element.
async function transition(reducedMotion = 'no-preference') {
    await tab.emulateMedia({ reducedMotion });
    await tab.goto(origin);

    return tab.evaluate(async () => {
        const viewTransition = document.startViewTransition(() => document.body.classList.add('moved'));
        await viewTransition.ready;
        const running = {};

        for (const animation of document.documentElement.getAnimations({ subtree: true })) {
            const pseudo = animation.effect.pseudoElement;
            running[pseudo] ??= [];
            running[pseudo].push(animation.animationName);
        }
        const duration = (pseudo) => getComputedStyle(document.documentElement, pseudo).animationDuration;
        const durations = Object.fromEntries(Object.keys(running).map((pseudo) => [pseudo, duration(pseudo)]));
        const groups = Object.keys(running).filter((pseudo) => pseudo.startsWith('::view-transition-group('));
        const oldNone = getComputedStyle(document.documentElement, '::view-transition-old(item-7)').visibility;
        viewTransition.skipTransition();

        return { running, durations, groups, oldNone };
    });
}

function names(result, part, name) {
    return result.running[`::view-transition-${part}(${name})`] ?? [];
}

describe('same-document transition', () => {
    test('ready effects replace the animations of the snapshots', async () => {
        const result = await transition();

        assert.deepEqual(names(result, 'old', 'card'), ['vt-to-left']);
        assert.deepEqual(names(result, 'new', 'card'), ['vt-from-right']);
        assert.deepEqual(names(result, 'old', 'up'), ['vt-to-up']);
        assert.deepEqual(names(result, 'new', 'up'), ['vt-from-down']);
        assert.deepEqual(names(result, 'old', 'custom'), ['vt-fade-out']);
        assert.deepEqual(names(result, 'new', 'custom'), ['vt-fade-in']);
        assert.equal(names(result, 'group', 'card').length, 1);
    });

    test('an effect on <html> applies to the whole page', async () => {
        const result = await transition();

        assert.deepEqual(names(result, 'old', 'root'), ['vt-to-up']);
        assert.deepEqual(names(result, 'new', 'root'), ['vt-from-down']);
    });

    test('duration reaches the group and both snapshots', async () => {
        const result = await transition();

        for (const part of ['group', 'old', 'new']) {
            assert.equal(result.durations[`::view-transition-${part}(card)`], '20s', part);
        }
    });

    test('match-element gets its own group with the effect', async () => {
        const result = await transition();
        const generated = result.groups.filter((pseudo) => !/\((root|card|hero|custom|up)\)/.test(pseudo));

        assert.equal(generated.length, 1);
        const name = generated[0].slice('::view-transition-group('.length, -1);
        assert.deepEqual(names(result, 'new', name), ['vt-from-left']);
    });

    test('a variant wins over a ready effect and styles one name', async () => {
        const result = await transition();

        assert.deepEqual(names(result, 'new', 'hero'), ['own']);
        assert.deepEqual(names(result, 'old', 'hero'), ['vt-scale-out']);
        assert.equal(result.durations['::view-transition-group(custom)'], '7s');
    });

    test('vt-none runs nothing and hides the old snapshot', async () => {
        const result = await transition();

        for (const part of ['group', 'old', 'new']) {
            assert.deepEqual(names(result, part, 'item-7'), [], part);
        }
        assert.equal(result.oldNone, 'hidden');
    });

    test('vt-name-none takes the element out', async () => {
        const result = await transition();

        assert.ok(!result.groups.includes('::view-transition-group(plain)'));
    });

    test('reduced motion: nothing moves, the cross-fade stays', async () => {
        const result = await transition('reduce');

        for (const name of ['card', 'up']) {
            assert.deepEqual(names(result, 'group', name), []);
            assert.ok(names(result, 'old', name).includes('-ua-view-transition-fade-out'), name);
            assert.ok(names(result, 'new', name).includes('-ua-view-transition-fade-in'), name);
        }
        assert.deepEqual(names(result, 'old', 'custom'), ['vt-fade-out']);
        assert.deepEqual(names(result, 'group', 'custom'), []);
    });
});

async function navigate(prefix) {
    await tab.goto(`${origin}${prefix}/list`);
    await tab.click('#open');
    await tab.waitForURL(`**${prefix}/detail`);
    await tab.waitForFunction(() => window.revealed !== undefined);

    return tab.evaluate(() => window.revealed);
}

describe('navigation between two documents', () => {
    test('runs the effect when both pages load navigation.css', async () => {
        const running = Object.fromEntries(await navigate(''));

        assert.equal(running['::view-transition-old(title)'], 'vt-to-left');
        assert.equal(running['::view-transition-new(title)'], 'vt-from-right');
        assert.ok(running['::view-transition-group(title)']);
    });

    test('does nothing without the opt-in', async () => {
        assert.equal(await navigate('/plain'), null);
    });
});
