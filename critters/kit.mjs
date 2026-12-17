// The pixel kit's sprites: every word, digit, object, prop and interface sprite the camp shows,
// three breathing frames each, plus the still ground, meadows and paths, as one-colour SVGs
// (currentColor) in herdr-app/sprite/kit/. Drawn with the kit itself (herdr-app/kit/pixel.js). Also writes herdr-app/kit/manifest.js: each sprite's
// file name (with a hash of its pixels, see spriteName) and size, which kit/ui.js lays out.
//
//   node critters/kit.mjs
//
// A mod that shows a new word adds it to kit/words.js and runs this again.
import { mkdirSync, readdirSync, rmSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { wordBlock, wordBare, heavyGlyph, breathing, bitmapSvg, wordSlug, FRAMES, spriteName } from "../herdr-app/kit/pixel.js";
import { SPRITES, PROPS, UI, groundTile, meadow, handPath } from "../herdr-app/kit/art.js";
import { GROUND, MEADOW, PATH, EDGE } from "../herdr-app/kit/sizes.js";
import { WORDS } from "../herdr-app/kit/words.js";

const APP = join(dirname(fileURLToPath(import.meta.url)), "../herdr-app");
const OUT = join(APP, "sprite/kit");

mkdirSync(OUT, { recursive: true });
for (const f of readdirSync(OUT)) if (f.endsWith(".svg")) rmSync(join(OUT, f));
let files = 0;
const put = (name, rows) => { writeFileSync(join(OUT, `${name}.svg`), bitmapSvg(rows)); files++; };
const manifest = {};
// The breathing is seeded by the plain name; the file is named by spriteName (new pixels, new path).
const breathe = (base, rows) => {
  const name = spriteName(base, rows);
  manifest[base] = { name, cols: rows[0].length, rows: rows.length };
  breathing(rows, base, FRAMES).forEach((r, k) => put(`${name}-${k}`, r));
};
// A still sprite (ground, meadow, paths, frame edges), named by its pixels the same way.
const still = (base, rows) => {
  const name = spriteName(base, rows);
  manifest[base] = { name, cols: rows[0].length, rows: rows.length };
  put(name, rows);
};

for (const word of WORDS) {
  // Each word twice: as a block (a state) and as bare letters (a thing).
  breathe(`word-${wordSlug(word)}`, wordBlock(word));
  breathe(`bare-${wordSlug(word)}`, wordBare(word));
}
// Digits, so counts are drawn too: one bare heavy digit each.
for (const d of "0123456789") breathe(`digit-${d}`, heavyGlyph(d, "digit:" + d));
for (const [name, rows] of Object.entries(SPRITES)) breathe(`obj-${name}`, rows);
for (const [name, p] of Object.entries(PROPS)) breathe(`prop-${name}`, p.rows);
for (const [name, rows] of Object.entries(UI)) breathe(`ui-${name}`, rows);
// Ground, meadows and paths are still: they're the level, not what lives on it.
GROUND.seeds.forEach((seed, i) => still(`ground-${i}`, groundTile(seed, GROUND.w, GROUND.h)));
for (const tone of MEADOW.tones) still(`meadow-${tone}`, meadow("camp", tone, MEADOW.w, MEADOW.h));
still("path-h", handPath("h", PATH.length, { thick: PATH.thick }));
still("path-v", handPath("v", PATH.length, { thick: PATH.thick, vertical: true }));
// The frame's four sides, each its own hand, dashed like the board's paths.
const edge = (side) => handPath("edge-" + side, EDGE.length, { thick: EDGE.thick, vertical: side === "left" || side === "right" });
still("edge-top", edge("top"));
still("edge-bottom", edge("bottom"));
still("edge-left", edge("left"));
still("edge-right", edge("right"));

const lines = Object.entries(manifest).map(([k, v]) => `  ${JSON.stringify(k)}: ${JSON.stringify(v)},`);
writeFileSync(join(APP, "kit/manifest.js"),
  "// Drawn by critters/kit.mjs: each breathing sprite's file name in sprite/kit and its size in kit pixels.\n" +
  `export const MANIFEST = {\n${lines.join("\n")}\n};\n`);
console.log(`${files} files, ${lines.length} sprites in ${OUT}`);
