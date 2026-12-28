// Only what CSS cannot express: variants with a value, and durations, which need a class name built from the value.
const PARTS = ['group', 'image-pair', 'old', 'new'];

const DURATIONS = [75, 100, 150, 200, 300, 500, 700, 1000];

function duration(value) {
    const transitionClass = `vt-duration-${value.replace(/[^\w-]/g, '_')}`;
    const group = `:where(:root, &)::view-transition-group(*.${transitionClass})`;

    return {
        '@property --tw-vt-duration': { syntax: '"*"', inherits: 'false' },
        '--tw-vt-duration': transitionClass,
        viewTransitionClass: 'var(--tw-vt-class,) var(--tw-vt-effect,) var(--tw-vt-duration,)',
        // The image pair and both snapshots inherit the duration from the group.
        [group]: { animationDuration: value },
        '@media (prefers-reduced-motion: reduce)': { [group]: { animationName: 'none' } },
    };
}

export default function viewTransitions({ matchUtilities, matchVariant }) {
    for (const part of PARTS) {
        // The extra `:root` lets a variant win over the ready effect classes.
        matchVariant(`vt-${part}`, (name) => `:root:where(:root, &)::view-transition-${part}(${name})`, {
            values: { DEFAULT: '*' },
        });
    }

    matchUtilities(
        { 'vt-duration': duration },
        { values: Object.fromEntries(DURATIONS.map((milliseconds) => [milliseconds, `${milliseconds}ms`])) },
    );
}
