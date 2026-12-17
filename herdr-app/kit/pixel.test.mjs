// The pixel kit's core.   node --test herdr-app/kit/pixel.test.mjs
import { test } from "node:test";
import assert from "node:assert/strict";
import { GLYPHS, LETTER_ROWS, heavyGlyph, wordBare, wordBlock, boil, breathing, bitmapSvg, wordSlug, spriteName, hash, FRAMES } from "./pixel.js";
import { WORDS } from "./words.js";
import { readFileSync, readdirSync, existsSync } from "node:fs";
import { fileURLToPath } from "node:url";
import { join, dirname } from "node:path";

const APP = join(dirname(fileURLToPath(import.meta.url)), "..");

test("every glyph is 5 rows of one width", () => {
  for (const [ch, g] of Object.entries(GLYPHS)) {
    assert.equal(g.length, 5, ch);
    assert.ok(g.every((r) => r.length === g[0].length && /^[#.]+$/.test(r)), ch);
  }
  for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789 ") assert.ok(GLYPHS[ch], `the alphabet has ${ch}`);
});

test("heavy letters have 2 pixel strokes, worn only at free corners", () => {
  for (const ch of "ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789") {
    const g = GLYPHS[ch], h = heavyGlyph(ch, "x");
    assert.equal(h.length, 10, ch);
    assert.equal(h[0].length, g[0].length * 2, ch);
    // Every skeleton pixel keeps at least 2 of its 4 doubled pixels (a lone tip, like the top of A, rounds to 2), so no stroke breaks.
    g.forEach((r, y) => [...r].forEach((c, x) => {
      const kept = [0, 1].flatMap((dy) => [0, 1].map((dx) => h[2 * y + dy][2 * x + dx])).filter((p) => p === "#").length;
      assert.ok(c === "#" ? kept >= 2 : kept <= 2, `${ch} at ${x},${y}`); // an empty cell holds at most a diagonal bridge
    }));
  }
  assert.deepEqual(heavyGlyph("A", "s"), heavyGlyph("A", "s"), "same seed, same letter");
});

test("a bare word is letters only; a block is the plate with them cut out and round corners", () => {
  const bare = wordBare("Needs you");
  assert.equal(bare.length, LETTER_ROWS);
  assert.ok(bare.every((r) => /^[#.]+$/.test(r) && r.length === bare[0].length));
  const rows = wordBlock("Needs you");
  assert.equal(rows.length, LETTER_ROWS + 4);
  assert.equal(rows[0].length, bare[0].length + 4);
  assert.equal(rows[0].slice(0, 2), "..");
  assert.equal(rows[2][2 + bare[0].indexOf("#")] ?? "", rows[2][2 + bare[0].indexOf("#")]);
  bare.forEach((r, y) => [...r].forEach((c, x) => assert.equal(rows[y + 2][x + 2], c === "#" ? "i" : "b")));
  assert.throws(() => wordBlock("é"), /no "É"|no "é"/);
  assert.throws(() => wordBare("é"), /no "É"|no "é"/);
});

test("breathing keeps frame 0, changes one to three outline pixels later, never a letter or a hole", () => {
  for (const word of WORDS) {
    const rows = wordBlock(word);
    const frames = breathing(rows, word);
    assert.equal(frames.length, FRAMES);
    assert.equal(frames[0], rows);
    for (const b of frames.slice(1)) {
      let changed = 0;
      rows.forEach((r, y) => [...r].forEach((c, x) => {
        if (b[y][x] !== c) { changed++; assert.notEqual(c, "i", `${word} keeps its letters`); }
      }));
      assert.ok(changed >= 1 && changed <= 3, `${word} changes ${changed}`);
    }
    assert.deepEqual(boil(rows, 1, word), frames[1], "the same frame breathes the same way");
  }
});

test("a sprite is a currentColor SVG at one unit a pixel, with the letters left out", () => {
  const svg = bitmapSvg(wordBlock("NEW"));
  assert.match(svg, new RegExp(`viewBox="0 0 \\d+ ${LETTER_ROWS + 4}"`));
  assert.match(svg, /fill="currentColor"/);
  assert.doesNotMatch(svg, /fill="(?!currentColor)/);
});

test("digits are square, so a 5 never reads as an S", () => {
  for (let d = 0; d < 10; d++) {
    const g = GLYPHS[String(d)], h = heavyGlyph(String(d), "x");
    // Every pixel of the skeleton stays a whole 2 by 2 block: no corner is worn away.
    g.forEach((row, y) => [...row].forEach((c, x) => { if (c === "#") for (const [dx, dy] of [[0, 0], [1, 0], [0, 1], [1, 1]])
      assert.equal(h[2 * y + dy][2 * x + dx], "#", `${d} at ${x},${y}`); }));
  }
});

test("a sprite's name changes with its pixels, and only then", () => {
  assert.equal(spriteName("bare-5h", wordBare("5H")), spriteName("bare-5h", wordBare("5H")));
  assert.notEqual(spriteName("x", ["#."]), spriteName("x", [".#"]));
});

test("slugs and hashes are stable", () => {
  assert.equal(wordSlug("NEEDS YOU"), "needs-you");
  assert.equal(hash("x"), hash("x"));
  assert.notEqual(hash("x"), hash("y"));
});

test("the manifest is current, its sprites exist, and every literal label in the mods has letters", async () => {
  const { MANIFEST } = await import("./manifest.js");
  const { SPRITES, PROPS, UI } = await import("./art.js");
  const want = {};
  for (const w of WORDS) { want[`word-${wordSlug(w)}`] = wordBlock(w); want[`bare-${wordSlug(w)}`] = wordBare(w); }
  for (let d = 0; d < 10; d++) want[`digit-${d}`] = heavyGlyph(String(d), "digit:" + d);
  for (const [n, rows] of Object.entries(SPRITES)) want[`obj-${n}`] = rows;
  for (const [n, p] of Object.entries(PROPS)) want[`prop-${n}`] = p.rows;
  for (const [n, rows] of Object.entries(UI)) want[`ui-${n}`] = rows;
  const STILL = /^(ground|meadow|path|edge)-/; // checked in the next test
  assert.deepEqual(Object.keys(MANIFEST).filter((k) => !STILL.test(k)).sort(), Object.keys(want).sort(), "run node critters/kit.mjs");
  for (const [base, rows] of Object.entries(want)) {
    const m = MANIFEST[base];
    assert.equal(m.name, spriteName(base, rows), `${base}: run node critters/kit.mjs`);
    assert.deepEqual([m.cols, m.rows], [rows[0].length, rows.length]);
    for (let k = 0; k < FRAMES; k++) assert.ok(existsSync(join(APP, "sprite/kit", `${m.name}-${k}.svg`)), `${m.name}-${k}.svg`);
  }
  const files = [];
  const walk = (d) => { for (const e of readdirSync(d, { withFileTypes: true })) {
    if (e.name === "kit" || e.name === "node_modules") continue;
    const p = join(d, e.name);
    if (e.isDirectory()) walk(p); else if (p.endsWith(".js")) files.push(p);
  } };
  walk(join(APP, "mods"));
  // state/title/heading and both words of a rule.
  const literal = /(?:\b(?:state|title|heading)\(|sectionLabel\(t, |\brule\("[^"]+", )"([^"]+)"/g;
  const ruleNoun = /\brule\("([^"]+)"/g;
  const labels = /label: "([^"]+)", (?:color|status):/g;
  for (const f of files) {
    const src = readFileSync(f, "utf8");
    if (!/from "\.\/(?:\.\.\/)*kit\/ui\.js"|from "\.\/style\.js"/.test(src)) continue;
    for (const m of src.matchAll(literal)) assert.ok(WORDS.includes(m[1].toUpperCase()), `${f}: "${m[1]}" has no plate`);
    for (const m of src.matchAll(ruleNoun)) assert.ok(WORDS.includes(m[1].toUpperCase()), `${f}: rule noun "${m[1]}" has no letters`);
    if (/state\((k|g)\.label/.test(src)) for (const m of src.matchAll(labels)) assert.ok(WORDS.includes(m[1].toUpperCase()), `${f}: label "${m[1]}" has no plate`);
  }
});

test("the still ground, meadows, paths and frame edges are in the manifest, named by their pixels, and exist", async () => {
  const { GROUND, MEADOW } = await import("./sizes.js");
  const { MANIFEST } = await import("./manifest.js");
  const bases = [...GROUND.seeds.map((_s, i) => `ground-${i}`), ...MEADOW.tones.map((t) => `meadow-${t}`), "path-h", "path-v",
    "edge-top", "edge-bottom", "edge-left", "edge-right"];
  for (const base of bases) {
    const m = MANIFEST[base];
    assert.ok(m, `${base}: run node critters/kit.mjs`);
    assert.match(m.name, new RegExp(`^${base}\\.[0-9a-f]{6}$`));
    assert.ok(existsSync(join(APP, "sprite/kit", `${m.name}.svg`)), `${m.name}.svg: run node critters/kit.mjs`);
  }
});
