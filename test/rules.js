// Turns compiled CSS into comparable rules, so the tests do not depend on how one Tailwind version prints it.
import { transform } from 'lightningcss';
import postcss from 'postcss';

// Old enough that nesting is flattened.
const targets = { chrome: 100 << 16 };

export function rules(css) {
    const flat = transform({ filename: 'out.css', code: Buffer.from(css), targets, minify: true }).code;
    const found = {};

    postcss.parse(String(flat)).walkRules((rule) => {
        const context = [];

        for (let parent = rule.parent; parent.type !== 'root'; parent = parent.parent) {
            if (parent.name === 'keyframes') {
                return;
            }
            if (parent.name === 'media') {
                context.unshift(`@media ${parent.params.replace(/\s/g, '')} `);
            }
        }

        for (const selector of postcss.list.comma(rule.selector)) {
            const key = context.join('') + selector;
            found[key] ??= {};
            rule.walkDecls((declaration) => {
                found[key][declaration.prop] = declaration.value.replace(/\s+/g, ' ').trim();
            });
        }
    });

    return found;
}
