# Theming

Every colour in the UI goes through a semantic token, so a theme is just a set of token overrides and components never name a palette colour directly

Two settings decide what renders, independent of each other

- Theme picks the palette, one of the ten registered in `src/theme/themes.ts`
- Color Style picks whether that palette renders light or dark, or follows the OS with `auto`

`theme/useTheme.ts` writes both onto the root element as `data-theme` and `data-color-style`, resolving `auto` to `dark` or `light` first, so the CSS never reasons about `auto` and exactly one block per theme matches at a time

## Files

- `src/style.css` is the entry stylesheet: Tailwind, then `styles/tokens.css`, then one file per theme in the order they appear in the Theme dropdown
- `src/styles/tokens.css` sets `color-scheme` so the browser draws form controls, scrollbars and the page canvas to match the colour style
- `src/styles/themes/<id>.css` holds one theme each, named after its id
- `src/theme/themes.ts` is the registry the Theme and Color Style dropdowns read from

## Token names

- `surface*` page and panel backgrounds, darkest to lightest in dark mode
- `line*` borders and dividers
- `content*` text, strongest to faintest
- `scrim` the modal backdrop
- `on-accent` text and icons sitting on a solid accent fill
- `primary` connected, seeding, confirm actions
- `danger` errors, stop, remove
- `warning` announcing, validation warnings, leecher counts
- `waiting` seeding but not currently reporting upload
- `info` completed, upload rate, announce action

Each accent comes in steps

- `<name>` solid fill, for example a primary button
- `<name>-strong` solid fill one step brighter, used for hover and focus borders
- `<name>-accent` coloured text on a surface
- `<name>-bright` and `<name>-brightest` brighter text inside soft badges
- `<name>-soft` tinted badge or toast background
- `<name>-soft-line` the border that pairs with `-soft`

## The default theme

`midnight.css` is shaped differently from the other theme files on purpose

- Its `@theme` block is what Tailwind builds the utility classes from (`bg-surface`, `text-content-secondary` and so on), so it holds real values: midnight's dark palette, which is also what renders before Vue mounts and writes `data-theme`
- Its `:root[data-color-style='light']` block is not qualified by `data-theme`, so it doubles as the light base any other theme inherits for tokens it does not override
- The light surface ramp mirrors the dark one (dark runs darkest to lightest, light runs lightest to darkest) so `raised` and `hover` keep meaning the same thing relative to the page
- Accent text moves to the 600 shades in light because the 400s used on dark surfaces are too pale on white
- The values are the exact Tailwind shades the UI used before tokens existed, which is why adopting tokens changed nothing visually

## Other themes

A theme that is not the default is written as two complete blocks, one per colour style, both qualified by `data-theme` and `data-color-style`

```css
:root[data-theme='<id>'][data-color-style='dark'] { ... }
:root[data-theme='<id>'][data-color-style='light'] { ... }
```

- Qualifying both attributes scores 0,3,0 and beats midnight's light block (0,2,0) on specificity, while a bare `:root[data-theme='<id>']` would tie with it and let import order decide, leaking dark values into light mode
- Both blocks are complete: every token a theme changes in dark is restated in light, so one file tells you what a colour actually is and a dark surface never ends up under light text
- `--color-on-accent` and `--color-scrim` may be left alone since white on a saturated fill and a black backdrop at 80% work in either colour style, but a theme with pale accent fills should override `--color-on-accent`
- Midnight goes first in `style.css` because it declares the tokens the others override, and beyond that import order does not decide which theme wins

## Adding a theme

1. Add `src/styles/themes/<id>.css` with a dark and a light block as above, using an id that matches `/^[a-z0-9-]+$/` and is at most 32 characters (what the backend config schema accepts)
2. Import it from `src/style.css` as `@import "./styles/themes/<id>.css";`
3. Add `{ id, label }` to `THEMES` in `src/theme/themes.ts`

Nothing else needs touching: the backend stores whatever id is selected without knowing the list, and `resolveTheme` falls back to the default for an id this build does not ship, so a theme from a newer build or a hand edited config still loads

`tests/ui/theme/contrast.test.ts` then checks every theme in both colour styles against minimum WCAG contrast ratios: 7:1 for body text, 4.5:1 for secondary text and accent text on panels, 3.5:1 for badge text on its soft background, 3:1 for muted text and for white on solid accent fills

`tests/ui/theme/themes.test.ts` fails when the three fall out of sync, for example a registered theme without a file, a file that is not imported or not registered, a missing dark or light block, tokens set in only one colour style, tokens absent from `@theme`, an unqualified block, or a block that skips the surface and content ramps

## Previewing and syncing

- Picking a theme or colour style in Settings previews it immediately, and closing Settings without saving snaps back to what is saved
- The backend broadcasts `config:updated` after any config change, so a theme changed in another tab or through the API applies everywhere without a reload

## Palette notes

Ember, warm and earthy

- Warmth comes from the hue of the surface ramp (around 75 instead of midnight's 262) and the parchment cast on the text, while surface chroma stays in midnight's near neutral band (0.012 to 0.022)
- Primary stays a moss green because an orange primary would sit about 15 degrees from the red used for errors
- `primary-strong` is held at 64% lightness so white still clears 3:1 on the Start Seeding hover fill
- Waiting is gold, kept 26 degrees off warning so the two badges never read alike
- Info is the one cool accent, which is what makes it read as a different role

Amethyst, violet and moody

- Surfaces rotate from blue slate into violet (around 292) with a little more chroma than midnight (0.03 to 0.038), because violet at that level reads as deliberate rather than grey
- Primary becomes violet instead of green, held at about 305 so a soft primary badge still separates from the violet panel behind it
- Danger stays red, the semantic that has to survive
- Info moves to cyan so completed and seeding never look like the same state

## The generated themes

Graphite, Frost, Ocean, Forest, Dune, Rose and Neon share one shape, taken from Amethyst: the same lightness ramp for surfaces, lines, text and every accent step, with each theme choosing its own hues and how much chroma the surfaces and text carry. Colours are kept inside sRGB by lowering chroma rather than letting the browser clip them, which is why some accents (cyan and teal at mid lightness) are less saturated than their neighbours

Graphite, neutral

- Surfaces carry almost no chroma (0.004), so the accents are the only colour on screen
- Primary is blue and info moves to violet so the two roles stay apart

Frost, soft and low glare

- The dark surfaces are lifted (21% to 41% lightness instead of 15% to 38%) and the text is slightly dimmer, trading some contrast for a calmer page; every pair still clears WCAG AA and body text stays above 13:1
- Primary is a muted green and info an icy cyan

Ocean, deep navy

- Surfaces sit at hue 238 with the most chroma of the cool themes, primary is aqua at 182 and info moves to indigo at 275 so completed never looks like seeding

Forest, green

- Surfaces lean green (155) and text is pulled toward moss (120) so the page does not read as tinted grey
- Primary is a brighter green at 138, separated from the surfaces by chroma rather than hue, and info is sky blue

Dune, sand

- Warm sand surfaces (82) with text pulled a little warmer, a sage primary (155, lower chroma) so it does not collide with Ocean's aqua, and indigo info

Rose, plum and rose

- Primary is rose at 345, which puts it close to a classic red, so danger moves to vermilion (38) to keep errors and seeding about 50 degrees apart and visibly different in both colour styles
- In dark mode primary-accent and danger-strong are lifted a step so they clear the same floors as the other themes

Neon, electric night

- The most saturated surfaces of any theme (0.07 at hue 282), a cyan primary and magenta info pushed to the gamut edge

