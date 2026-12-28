# tailwindcss-vt

Utilities for the browser's [View Transitions API](https://developer.mozilla.org/en-US/docs/Web/API/View_Transition_API) in [Tailwind CSS 4](https://tailwindcss.com): name an element and style its transition right in the markup.

![A card half way through growing into the header of the detail page](docs/transition.png)

- **`vt-name-[hero]`** and **`vt-class-[card]`** set `view-transition-name` and `view-transition-class`.
- **`vt-fade`**, **`vt-slide-left`**, **`vt-scale`** and others give a moving element a ready animation.
- **`vt-old-[hero]:`**, **`vt-new-[hero]:`** and **`vt-group-[hero]:`** style the snapshots with any Tailwind utility.

It is CSS and a small build-time plugin. Nothing runs in the browser.

## Install

```sh
npm install github:bydarkpixel/tailwindcss-vt#v0.1.1
```

You need Tailwind CSS 4.0 or newer.

```css
@import 'tailwindcss';
@import 'tailwindcss-vt';
```

## Use

Give the same name to an element before and after the change. The browser moves and resizes it from one to the other.

```html
<!-- list page -->
<img class="vt-name-[cover] size-24" src="/cover.jpg" />

<!-- detail page -->
<img class="vt-name-[cover] w-full" src="/cover.jpg" />
<p class="vt-name-[details] vt-slide-up vt-duration-500">...</p>
```

Then start a transition in one of these ways.

### Inertia

```vue
<Link href="/places/1" view-transition>North Lake</Link>
```

```js
router.visit('/places/1', { viewTransition: true });
```

See [view transitions in the Inertia docs](https://laravel.com/inertia/docs/v3/the-basics/view-transitions).

### Livewire

Livewire 4 animates a `wire:navigate` visit only for elements marked with `wire:transition.navigate`, and that attribute sets the name itself. Add the classes for the style:

```blade
<h1 wire:transition.navigate="post-{{ $post->id }}" class="vt-fade vt-duration-300">{{ $post->title }}</h1>
```

See [wire:navigate in the Livewire docs](https://livewire.laravel.com/docs/4.x/navigate).

### Plain multi-page sites

Add one more import, and links between your pages animate without JavaScript:

```css
@import 'tailwindcss-vt/navigation.css';
```

It adds `@view-transition { navigation: auto; }`. Both pages must load it, and they must have the same origin.

### Your own JavaScript

```js
if (!document.startViewTransition) {
    update();
} else {
    document.startViewTransition(update);
}
```

## Names from your data

Tailwind reads your files as text, so `vt-name-[post-{{ $post->id }}]` does not work. Put the name in a CSS variable:

```blade
<img style="--vt: post-{{ $post->id }}" class="vt-name-(--vt)">
```

A name must be unique on the page. It must not start with a digit.

## Utilities

| Class | What it does |
| --- | --- |
| `vt-name-[hero]`, `vt-name-(--vt)` | `view-transition-name`. |
| `vt-name-none` | No separate transition, for example `md:vt-name-none`. |
| `vt-name-match-element` | The browser makes up a name. Only for changes within one document, such as sorting a list. |
| `vt-class-[card]`, `vt-class-[card_large]`, `vt-class-(--kind)`, `vt-class-none` | `view-transition-class`, one or more. |
| `vt-fade` | The old snapshot fades out, then the new one fades in. |
| `vt-slide-left`, `vt-slide-right`, `vt-slide-up`, `vt-slide-down` | Both snapshots slide `2rem` in that direction and fade. |
| `vt-scale` | The old snapshot shrinks away, the new one grows in. |
| `vt-none` | No animation, the new state shows at once. |
| `vt-duration-300`, `vt-duration-[1.2s]` | Duration. Numbers: 75, 100, 150, 200, 300, 500, 700, 1000 (ms). |

The effects and durations need a name on the same element. You can combine them with your own class: `vt-name-[hero] vt-class-[card] vt-scale vt-duration-500`.

The name of the whole page is `root`, so `<html class="vt-slide-left">` slides the page.

## Style the snapshots

The browser draws a transition with [pseudo-elements](https://developer.mozilla.org/en-US/docs/Web/CSS/::view-transition-old) that belong to `<html>`, not to your element. These variants reach them:

| Variant | Pseudo-element |
| --- | --- |
| `vt-group-[hero]:` | `::view-transition-group(hero)`, the box that moves |
| `vt-image-pair-[hero]:` | `::view-transition-image-pair(hero)` |
| `vt-old-[hero]:` | `::view-transition-old(hero)`, the old snapshot |
| `vt-new-[hero]:` | `::view-transition-new(hero)`, the new snapshot |

In the brackets you can write a name, a class as `*.card`, or you leave the brackets out (`vt-old:`) for every element. A variant wins over a ready effect.

```html
<!-- `leave` is your own @keyframes -->
<div class="vt-old-[hero]:animate-[leave_200ms] vt-group-[*.card]:[animation-timing-function:ease-in-out]"></div>
```

**A variant is global.** You may write it on any element, and it styles that name on the whole site, also when this element is not on the page.

For the same reason a variant cannot look at the element. Media queries work: `md:vt-old-[hero]:…`, `motion-reduce:vt-old-[hero]:…`. Conditions such as `hover:`, `data-[…]:`, `group-…:` or a `dark:` that depends on a class are ignored, and the style is always on. For a dark mode with a class, write the rule in your CSS:

```css
.dark::view-transition-old(hero) {
    animation-duration: 500ms;
}
```

### Pictures that change their shape

If the two states have different aspect ratios, the snapshots stick out of the moving box. Give the elements `vt-class-[cover]` and add this once:

```html
<main class="vt-image-pair-[*.cover]:overflow-clip vt-old-[*.cover]:h-full vt-old-[*.cover]:object-cover vt-new-[*.cover]:h-full vt-new-[*.cover]:object-cover">
```

## Reduced motion

For users who [ask for less motion](https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-motion), elements with a ready effect or `vt-duration-*` do not travel: they jump to the new place. The slide and scale effects become a plain cross-fade, and `vt-fade` stays.

Elements with only a name, and your own animations, are not changed. To stop all movement:

```html
<html class="motion-reduce:vt-group:animate-none">
```

## Tailwind prefix

With `@import 'tailwindcss' prefix(tw);` write `tw:vt-name-[hero]`, `tw:vt-slide-left` and `tw:vt-old-[hero]:opacity-0`.

## Browser support

| Feature | Chrome, Edge | Firefox | Safari |
| --- | --- | --- | --- |
| Transitions within one document (Inertia, Livewire, your own JavaScript) | 111 | 144 | 18 |
| `vt-class-*`, ready effects, `vt-duration-*`, `*.card` | 125 | 144 | 18.2 |
| `vt-name-match-element` | 137 | 144 | 18.4 |
| Between two documents (`navigation.css`) | 126 | 162 | 18.2 |

From [MDN browser compatibility data](https://github.com/mdn/browser-compat-data) and [Can I use](https://caniuse.com/view-transitions), December 2026.

Older browsers ignore the CSS they do not know. The page changes at once, without animation, and nothing breaks. Where names work but classes do not, you get the browser's default cross-fade. Your own JavaScript must check for `document.startViewTransition` as shown above.

## Good to know

- The value goes in brackets: `vt-name-[hero]`, not `vt-name-hero`.
- Tailwind turns `_` in brackets into a space. Use `-` in names.
- If two visible elements have the same name, the browser skips the whole transition.
- Give a `<span>` or other inline text `inline-block` before you name it.
- View transitions are CSS animations, so Tailwind's `duration-*` and `ease-*` classes have no effect on them.
- `vt-duration-(--speed)` reads the variable from `<html>`, not from the element.
- The tests run in Chromium. Firefox and Safari are not tested.

## Demo

```sh
git clone https://github.com/bydarkpixel/tailwindcss-vt
cd tailwindcss-vt && npm install && npm run demo
```

Then open `http://127.0.0.1:4175` and click a card.

## Tests

```sh
npx playwright-core install --only-shell chromium
npm test
```

## Help

Questions and bugs: [open an issue](https://github.com/bydarkpixel/tailwindcss-vt/issues). If you want somebody to set this up for you, write to [DarkPixel](https://dark-pixel.com).

## License

MIT. This is an independent add-on, not made by Tailwind Labs.
