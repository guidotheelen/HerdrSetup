// The kit's art: every bitmap the game draws, as rows of "#" and ".". Pure data and pure
// functions, no Herdr imports: critters/kit.mjs draws them as sprites for the interface (herdr-app/sprite/kit/).
import { stream } from "./pixel.js";

// Objects, 16 by 16, solid and a little lopsided, with clipped corners; details are gaps.
export const SPRITES = Object.freeze({
  // service: a cottage with a chimney, a window and a door
  house: [
    "..........##....",
    "....#####.##....",
    "...##########...",
    "..############..",
    ".##############.",
    "################",
    "................",
    ".##############.",
    ".##############.",
    ".##..##########.",
    ".##..####...###.",
    ".########...###.",
    ".########...###.",
    ".########...###.",
    ".########...###.",
    "..#######...##..",
  ],
  // store: a round-lidded chest with a lock
  chest: [
    "................",
    "................",
    "...##########...",
    "..############..",
    ".##############.",
    ".##############.",
    ".##############.",
    "................",
    ".######..######.",
    ".#####....#####.",
    ".######..######.",
    ".##############.",
    ".##############.",
    ".##############.",
    "..############..",
    "................",
  ],
  // queue: a cart with a heap of ore, on two wheels
  cart: [
    "................",
    ".....##.........",
    "...#####.##.....",
    "..##########....",
    ".############...",
    "................",
    "################",
    ".##############.",
    ".##############.",
    "..############..",
    "................",
    "..###......###..",
    ".#####....#####.",
    ".##.##....##.##.",
    "..###......###..",
    "................",
  ],
  // external: a round portal with an eye in its middle
  portal: [
    ".....######.....",
    "...##########...",
    "..############..",
    ".######..######.",
    ".####......####.",
    "####...##...####",
    "###...####...###",
    "###..##..##..###",
    "###..##..##..###",
    "###...####...###",
    "####...##...####",
    ".####......####.",
    ".######..######.",
    "..############..",
    "...##########...",
    ".....######.....",
  ],
  // service: a keep's tower with battlements, a window and an arched door
  tower: [
    ".##..##..##..##.",
    ".##..##..##..##.",
    ".##############.",
    ".##############.",
    "..############..",
    "..#####..#####..",
    "..#####..#####..",
    "..############..",
    "..############..",
    "..############..",
    "..############..",
    "..############..",
    "..#####..#####..",
    "..####....####..",
    "..####....####..",
    ".#####....#####.",
  ],
  // store: a barrel with two hoops
  barrel: [
    "....########....",
    "..############..",
    ".##############.",
    "................",
    ".##############.",
    "################",
    "################",
    "################",
    "################",
    "################",
    "################",
    ".##############.",
    "................",
    ".##############.",
    "..############..",
    "....########....",
  ],
  // store: a crate with a cross brace
  crate: [
    "################",
    "################",
    "####........####",
    "##.##......##.##",
    "##..##....##..##",
    "##...##..##...##",
    "##....####....##",
    "##.....##.....##",
    "##....####....##",
    "##...##..##...##",
    "##..##....##..##",
    "##.##......##.##",
    "####........####",
    "###..........###",
    "################",
    "################",
  ],
  // queue: a boat with a sail, on the waves
  boat: [
    ".......#........",
    ".......##.......",
    ".......###......",
    ".......####.....",
    ".......#####....",
    ".......######...",
    ".......#######..",
    ".......#........",
    "################",
    ".##############.",
    ".##############.",
    "..############..",
    "...##########...",
    "................",
    ".##..##..##..##.",
    "..##..##..##..##",
  ],
  // external: a rain cloud, somewhere else
  cloud: [
    "................",
    "................",
    "................",
    ".....####.......",
    "....######......",
    "...########.###.",
    "...############.",
    ".##############.",
    "################",
    "################",
    "################",
    ".##############.",
    "................",
    "..#...#...#...#.",
    ".#...#...#...#..",
    "................",
  ],
});

// Props for the empty ground, each in its own colour (propColour), smaller and quieter than objects.
export const PROPS = Object.freeze({
  sprout: { tone: "leaf", rows: [".#...#.", "###.###", ".##.##.", "..###..", "...#...", "...#..."] },
  tuft: { tone: "leaf", rows: ["#..#..#", "#.##.#.", ".###.#.", ".#####."] },
  flower: { tone: "petal", rows: [".#.#.", "#####", ".###.", "#####", ".#.#.", "..#..", ".##.."] },
  mushroom: { tone: "cap", rows: ["..###..", ".#####.", "##.####", "#######", "..###..", "..###.."] },
  pebble: { tone: "stone", rows: ["..###..", ".#####.", "#######", ".#####."] },
  bush: { tone: "leaf", rows: ["..###..", ".#####.", "###.###", "#######", ".#####.", "...#..."] },
  bell: { tone: "petal", rows: ["..#..", ".###.", ".###.", "#####", "..#..", "..#.."] },
  boulder: { tone: "stone", rows: ["...##...", "..####..", ".######.", "###.####", "########"] },
});


// The interface's own pieces.
export const UI = Object.freeze({
  // A pointer for the selected row: a chunky arrow pointing right.
  pointer: ["##....", "####..", "######", "######", "####..", "##...."],
  // Checkboxes: an open square, and one with a heavy tick in it.
  checkOff: ["########", "##....##", "#......#", "#......#", "#......#", "#......#", "##....##", "########"],
  checkOn: ["########", "##....##", "#.....##", "##...###", "###.###.", "#.####.#", "##.##.##", "########"],
  // One cell of a meter, full and empty.
  cellOn: ["###", "###", "###", "###", "###"],
  cellOff: ["###", "#.#", "#.#", "#.#", "###"],
  // A little heart, a star and a flag: things the game hands out when work is done.
  heart: [".##.##.", "#######", "#######", ".#####.", "..###..", "...#..."],
  star: ["...#...", "...#...", "#######", ".#####.", "..###..", ".##.##.", "##...##"],
  flag: ["#####.", "######", "#####.", "#.....", "#.....", "#....."],
});

/** The ground's grid: one cell is CELL pixels square, and a tile is a whole number of cells. */
export const CELL = 10;

/**
 * Floor of a level: a square grid, a small dot at each cell's corner, and now and then a cell
 * filled with a smaller square, like a worn tile. Rows of "#" and ".".
 */
export function groundTile(seed, w, h) {
  const rows = Array.from({ length: h }, () => Array(w).fill("."));
  const rnd = stream("ground:" + seed);
  const dot = (x, y, s) => { for (let j = 0; j < s; j++) for (let i = 0; i < s; i++) if (y + j < h && x + i < w) rows[y + j][x + i] = "#"; };
  for (let y = 0; y < h; y += CELL) for (let x = 0; x < w; x += CELL) {
    dot(x, y, 1);
    if (rnd() < 0.025) dot(x + 3, y + 3, 4);
  }
  return rows.map((r) => r.join(""));
}

/**
 * A meadow: props of one tone along a strip `w` pixels wide, set down in small patches of the same
 * prop with wide gaps between, like flowers at the edge of a level. Rows of "#" and ".".
 */
export function meadow(seed, tone, w, h = 10) {
  const rows = Array.from({ length: h }, () => Array(w).fill("."));
  // One plan for every tone, so the strips laid over each other never overlap: small patches of
  // one kind (one to three props), far apart, most of the ground left empty.
  const rnd = stream(`meadow:${seed}`);
  const all = Object.values(PROPS);
  let x = 6 + Math.floor(rnd() * 30);
  while (x < w - 12) {
    const p = all[Math.floor(rnd() * all.length)];
    const count = 1 + Math.floor(rnd() * 3);
    for (let c = 0; c < count && x < w - 12; c++) {
      const top = h - p.rows.length;
      if (p.tone === tone) p.rows.forEach((r, j) => [...r].forEach((ch, i) => { if (ch === "#" && top + j >= 0) rows[top + j][x + i] = "#"; }));
      x += p.rows[0].length + 2;
    }
    x += 26 + Math.floor(rnd() * 44);
  }
  return rows.map((r) => r.join(""));
}

/**
 * A path drawn by hand: dashes of uneven length along `length` pixels, `thick` pixels wide, gaps
 * always open, and the hand wandering: each dash sits on one of two lanes a pixel apart, sometimes
 * stepping to the other halfway along. So the result is `thick + 1` rows (columns when `vertical`)
 * of "#" and ".".
 */
export function handPath(seed, length, { thick = 1, vertical = false } = {}) {
  const rows = Array.from({ length: thick + 1 }, () => Array(length).fill("."));
  const rnd = stream("path:" + seed);
  let x = 0, lane = 0;
  while (x < length) {
    const dash = 3 + Math.floor(rnd() * 3), gap = 2 + Math.floor(rnd() * 2);
    if (rnd() < 0.4) lane = 1 - lane;
    const step = rnd() < 0.3 ? 1 + Math.floor(rnd() * (dash - 1)) : -1;
    for (let i = 0; i < dash && x + i < length; i++) {
      const l = step >= 0 && i >= step ? 1 - lane : lane;
      for (let r = 0; r < thick; r++) rows[l + r][x + i] = "#";
    }
    if (step >= 0) lane = 1 - lane;
    x += dash + gap;
  }
  const out = rows.map((r) => r.join(""));
  if (!vertical) return out;
  return Array.from({ length }, (_, i) => out.map((r) => r[i]).join(""));
}
