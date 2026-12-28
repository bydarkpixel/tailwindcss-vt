import assert from 'node:assert/strict';
import { describe, test } from 'node:test';
import { build } from './build.js';
import { rules } from './rules.js';

const markup = `
<html class="vt-old:animate-none motion-reduce:vt-group:animate-none">
<img class="vt-name-[hero] vt-duration-500">
<h1 class="vt-name-(--title) md:vt-name-none">
<li class="vt-name-match-element vt-class-[card_fast]"></li>
<li class="vt-class-(--kind) vt-class-none vt-fade"></li>
<main class="vt-slide-left vt-slide-right vt-slide-up vt-slide-down vt-scale vt-none"></main>
<div class="vt-group-[card]:ease-linear vt-image-pair-[card]:opacity-50 vt-new-[*.vt-fade]:invisible"></div>
<div class="vt-duration-[1.2s] vt-duration-42 vt-name-hero vt-slide vt-unknown"></div>
`;

const compiled = rules(build(markup));
const keys = Object.keys(compiled);
const classes = 'var(--tw-vt-class,) var(--tw-vt-effect,) var(--tw-vt-duration,)';

// Attribute order, quotes and escaping differ between versions, so class names are compared unescaped.
function rule(selector, context = '') {
    const key = keys.find((candidate) => candidate.replaceAll('\\', '') === context + selector);
    assert.ok(key, `no rule for ${context}${selector}\n${keys.join('\n')}`);

    return compiled[key];
}

function snapshot(part, name, utility) {
    return `:where(:root,.${utility})::view-transition-${part}(${name})`;
}

const motion = '@media (prefers-reduced-motion:no-preference) ';
const reduced = '@media (prefers-reduced-motion:reduce) ';

describe('names and classes', () => {
    test('name', () => {
        assert.equal(rule('.vt-name-[hero]')['view-transition-name'], 'hero');
        assert.equal(rule('.vt-name-(--title)')['view-transition-name'], 'var(--title)');
        assert.equal(rule('.vt-name-match-element')['view-transition-name'], 'match-element');
        assert.ok(keys.some((key) => key.includes('md\\:vt-name-none')));
    });

    test('class', () => {
        assert.equal(rule('.vt-class-[card_fast]')['--tw-vt-class'], 'card fast');
        assert.equal(rule('.vt-class-[card_fast]')['view-transition-class'], classes);
        assert.equal(rule('.vt-class-(--kind)')['--tw-vt-class'], 'var(--kind)');
        assert.equal(rule('.vt-class-none')['view-transition-class'], 'none');
    });

    test('a bare word is not a name, and unknown utilities produce nothing', () => {
        for (const utility of ['vt-name-hero', 'vt-duration-42', 'vt-slide)', 'vt-unknown']) {
            assert.ok(!keys.some((key) => key.includes(utility)), utility);
        }
    });
});

describe('ready effects', () => {
    test('each effect joins view-transition-class, so it combines with a class and a duration', () => {
        for (const effect of ['fade', 'slide-left', 'slide-right', 'slide-up', 'slide-down', 'scale', 'none']) {
            assert.equal(rule(`.vt-${effect}`)['--tw-vt-effect'], `vt-${effect}`);
            assert.equal(rule(`.vt-${effect}`)['view-transition-class'], classes);
        }
    });

    test('effects that move are only used without reduced motion', () => {
        const expected = {
            'vt-slide-left': ['vt-to-left', 'vt-from-right'],
            'vt-slide-right': ['vt-to-right', 'vt-from-left'],
            'vt-slide-up': ['vt-to-up', 'vt-from-down'],
            'vt-slide-down': ['vt-to-down', 'vt-from-up'],
            'vt-scale': ['vt-scale-out', 'vt-scale-in'],
        };

        for (const [utility, [out, into]] of Object.entries(expected)) {
            const name = `*.${utility}`;
            assert.equal(rule(snapshot('old', name, utility), motion)['animation-name'], out);
            assert.equal(rule(snapshot('new', name, utility), motion)['animation-name'], into);
            assert.equal(rule(snapshot('group', name, utility), reduced)['animation-name'], 'none');
        }
    });

    test('fade does not move, but the box does not travel with reduced motion', () => {
        assert.equal(rule(snapshot('old', '*.vt-fade', 'vt-fade'))['animation-name'], 'vt-fade-out');
        assert.equal(rule(snapshot('group', '*.vt-fade', 'vt-fade'), reduced)['animation-name'], 'none');
    });

    test('none', () => {
        assert.match(rule(snapshot('group', '*.vt-none', 'vt-none')).animation, /none/);
        assert.match(rule(snapshot('new', '*.vt-none', 'vt-none')).animation, /none/);
        assert.equal(rule(snapshot('old', '*.vt-none', 'vt-none')).visibility, 'hidden');
    });

    test('duration, from the list and arbitrary', () => {
        assert.equal(rule('.vt-duration-500')['--tw-vt-duration'], 'vt-duration-500ms');
        const group = snapshot('group', '*.vt-duration-500ms', 'vt-duration-500');
        assert.equal(rule(group)['animation-duration'], '.5s');
        assert.equal(rule(group, reduced)['animation-name'], 'none');
        const arbitrary = snapshot('group', '*.vt-duration-1_2s', 'vt-duration-[1.2s]');
        assert.equal(rule(arbitrary)['animation-duration'], '1.2s');
    });
});

describe('variants', () => {
    test('reach the pseudo-elements from any element', () => {
        const variant = (part, name, utility) => `:root:where(:root,.${utility})::view-transition-${part}(${name})`;

        assert.equal(rule(variant('old', '*', 'vt-old:animate-none')).animation, 'none');
        assert.ok(rule(variant('group', 'card', 'vt-group-[card]:ease-linear')));
        assert.ok(rule(variant('image-pair', 'card', 'vt-image-pair-[card]:opacity-50')).opacity);
        assert.equal(rule(variant('new', '*.vt-fade', 'vt-new-[*.vt-fade]:invisible')).visibility, 'hidden');
        assert.ok(rule(variant('group', '*', 'motion-reduce:vt-group:animate-none'), reduced));
    });
});

describe('setup', () => {
    test('nothing is emitted for unused utilities', () => {
        const css = build('<div class="flex">');

        assert.doesNotMatch(css, /view-transition/);
    });

    test('Tailwind itself has no utility with these names', () => {
        const css = build(markup, { plugin: false });

        assert.doesNotMatch(css, /\.[\w\\:-]*vt-/);
    });

    test('prefix', () => {
        const prefixed = Object.keys(
            rules(build('<div class="tw:vt-name-[hero] tw:vt-slide-left tw:vt-old-[hero]:hidden">', { prefix: 'tw' })),
        ).map((key) => key.replaceAll('\\', ''));

        assert.ok(prefixed.includes('.tw:vt-name-[hero]'));
        assert.ok(prefixed.includes(':root:where(:root,.tw:vt-old-[hero]:hidden)::view-transition-old(hero)'));
        // view-transition-class values are not CSS class names, so the prefix does not change them.
        assert.ok(prefixed.includes(`${motion}${snapshot('old', '*.vt-slide-left', 'tw:vt-slide-left')}`));
        assert.deepEqual(
            Object.keys(rules(build('<div class="vt-slide-left">', { prefix: 'tw' }))).filter((key) =>
                key.includes('vt-'),
            ),
            [],
        );
    });

    test('cross-document navigation is opt-in', () => {
        assert.doesNotMatch(build('<div class="vt-fade">'), /@view-transition/);
        assert.match(build('<div>', { navigation: true }), /@view-transition\s*\{\s*navigation:\s*auto/);
    });
});
