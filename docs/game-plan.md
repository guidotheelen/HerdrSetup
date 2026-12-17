# Herdr as one big game

The whole camp layout should feel like one puzzle-game level map, built from one kit of
components. Rules: take the principles of games like *Baba Is You* only (things are bare words,
states are blocks, an inactive thing is its own colour gone quiet, one flat colour per object,
ground is masses, paths are light dashes, props fill empty space, only what is alive breathes,
gently). Never that game's sprites, palette, lettering, stacked word tiles or level badges. Keep
the camp colours, Pixel Operator for names and running text, and the peons.

## The kit (herdr-app/kit)

- `pixel.js` — pure: alphabet, heavy letters, words, blocks, breathing, sprites (objects, props,
  pointer, checkbox, meter cells, ground tiles), SVG output.
- `words.js` — the words with drawn sprites.
- `ui.js` — GPUI components. Mods call these and do no pixel styling of their own:
  - `title(text)` bare word, `state(text, tone)` block, `rule(noun, state)` sentence
  - `button(label, {primary})`, `check(on)`, `meter(fraction)`
  - `ground(seed)` texture layer, `scatter(seed)` props layer, `path()` dashed divider
  - `pointer()` breathing cursor for the selected row, `box()` dialog frame, `notch()`
  - `Beat` — one clock for every mod (wall clock, so all breathe in phase), gated by
    `alive()`, window visibility and the layout's Motion option
- `critters/kit.mjs` draws every sprite; `node --test herdr-app/kit/pixel.test.mjs`.

## Surfaces

- [x] kit components + gallery tab (`kit-gallery`: every component, every state)
- [x] sidebar: brand rule, spaces, agents (ground, paths between lists, pointer, props)
- [x] inbox: dialog-box cards, pixel buttons, rule sentences, empty state as a scene with props
- [x] tabs bar, pane header, status bar (meters as cell bars, counts)
- [x] toast (`camp-toast`, layout root `toast`)
- [x] menus: `camp-menu` (terminal right-click via layout root, tab and space menus), `camp-new-menu`
- [x] panels: `camp-files`, `camp-changes` (titles, git states as blocks)
- [x] layout option: Motion on/off
- [x] README, NOTICE, tests

Out of reach: `confirm`, `prompt`, `help`, `picker` (Herdr opens them itself).
