// The pixel kit's core: bitmaps, a block alphabet, word plates and the board's gentle breathing.
// Pure JavaScript with no Herdr imports, so Node tests it and critters/kit.mjs draws sprites with it.
// One copy lives in herdr-app/kit/; install.sh copies it into every mod's own kit/ folder, because
// Herdr lets a mod import only from its own folder.

/** Frames a breathing sprite has; frame 0 is the still picture. */
export const FRAMES = 3;
/** Milliseconds a frame shows: slow enough to read as breathing, not flicker. */
export const BEAT = 260;

// The alphabet's skeleton: 5 pixels high, 3 wide where it can be, 5 where a letter needs the room.
// Words are drawn from it at double weight (heavyGlyph), like letters painted with a fat brush.
export const GLYPHS = Object.freeze({
  A: [".#.", "#.#", "###", "#.#", "#.#"], B: ["##.", "#.#", "##.", "#.#", "##."],
  C: [".##", "#..", "#..", "#..", ".##"], D: ["##.", "#.#", "#.#", "#.#", "##."],
  E: ["###", "#..", "##.", "#..", "###"], F: ["###", "#..", "##.", "#..", "#.."],
  G: [".##", "#..", "#.#", "#.#", ".##"], H: ["#.#", "#.#", "###", "#.#", "#.#"],
  I: ["###", ".#.", ".#.", ".#.", "###"], J: ["..#", "..#", "..#", "#.#", ".#."],
  K: ["#.#", "#.#", "##.", "#.#", "#.#"], L: ["#..", "#..", "#..", "#..", "###"],
  M: ["#...#", "##.##", "#.#.#", "#...#", "#...#"], N: ["#..#", "##.#", "#.##", "#..#", "#..#"],
  O: [".#.", "#.#", "#.#", "#.#", ".#."], P: ["##.", "#.#", "##.", "#..", "#.."],
  Q: [".#.", "#.#", "#.#", "#.#", ".##"], R: ["##.", "#.#", "##.", "#.#", "#.#"],
  S: [".##", "#..", ".#.", "..#", "##."], T: ["###", ".#.", ".#.", ".#.", ".#."],
  U: ["#.#", "#.#", "#.#", "#.#", "###"], V: ["#.#", "#.#", "#.#", "#.#", ".#."],
  W: ["#...#", "#...#", "#.#.#", "##.##", "#...#"], X: ["#.#", "#.#", ".#.", "#.#", "#.#"],
  Y: ["#.#", "#.#", ".#.", ".#.", ".#."], Z: ["###", "..#", ".#.", "#..", "###"],
  0: [".#.", "#.#", "#.#", "#.#", ".#."], 1: [".#.", "##.", ".#.", ".#.", "###"],
  2: ["##.", "..#", ".#.", "#..", "###"], 3: ["##.", "..#", ".#.", "..#", "##."],
  4: ["#.#", "#.#", "###", "..#", "..#"], 5: ["###", "#..", "###", "..#", "###"],
  6: [".##", "#..", "###", "#.#", "###"], 7: ["###", "..#", ".#.", ".#.", ".#."],
  8: ["###", "#.#", "###", "#.#", "###"], 9: ["###", "#.#", "###", "..#", "##."],
  " ": ["..", "..", "..", "..", ".."], "!": ["#", "#", "#", ".", "#"], "?": ["##.", "..#", ".#.", "...", ".#."],
  "-": ["...", "...", "###", "...", "..."], "'": ["#", "#", ".", ".", "."],
});

const glyphOf = (ch, word) => {
  const g = GLYPHS[ch];
  if (!g) throw new Error(`The pixel alphabet has no "${ch}" (in "${word}").`);
  return g;
};
const px = (rows, x, y) => (y >= 0 && y < rows.length && x >= 0 && x < rows[0].length ? rows[y][x] : ".");

/** Rows of letters drawn at double weight: 10 high, plus one for the letters that sit a pixel low. */
export const LETTER_ROWS = 11;

/**
 * A glyph at double weight (2 pixel strokes), its free outer corners worn round at random, so the
 * letters look drawn rather than typeset. Digits stay square: a worn 5 reads as an S. A corner is free when the pixels beside it, above or below
 * it and diagonal to it are empty: wearing it never cuts a join. Same seed, same letter.
 */
export function heavyGlyph(ch, seed) {
  const g = glyphOf(ch, ch);
  const out = g.flatMap((r) => { const d = [...r].map((c) => c + c).join(""); return [[...d], [...d]]; });
  // Bridge diagonal joins (the middle of S, the tip of A) so a diagonal stroke is 2 pixels thick too.
  for (let y = 0; y + 1 < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    for (const dx of [-1, 1]) {
      if (g[y][x] !== "#" || px(g, x + dx, y + 1) !== "#" || px(g, x + dx, y) === "#" || px(g, x, y + 1) === "#") continue;
      const near = dx > 0 ? 2 * x + 1 : 2 * x, far = dx > 0 ? 2 * x + 2 : 2 * x - 1;
      out[2 * y + 1][far] = "#";
      out[2 * y + 2][near] = "#";
    }
  }
  const rnd = stream(seed);
  if (/[0-9]/.test(ch)) return out.map((r) => r.join(""));
  for (let y = 0; y < g.length; y++) for (let x = 0; x < g[0].length; x++) {
    if (g[y][x] !== "#") continue;
    for (const [dx, dy] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) {
      if (px(g, x + dx, y) === "#" || px(g, x, y + dy) === "#" || px(g, x + dx, y + dy) === "#") continue;
      if (rnd() < 0.6) out[2 * y + (dy > 0 ? 1 : 0)][2 * x + (dx > 0 ? 1 : 0)] = ".";
    }
  }
  return out.map((r) => r.join(""));
}

/**
 * A word as bare letters, for a thing (a title, a name): heavy glyphs 2 pixels apart, some sitting
 * a pixel low, as if set down by hand. Rows of "#" and ".". Throws on a character the alphabet lacks.
 */
export function wordBare(word) {
  const W = String(word).toUpperCase();
  for (const ch of W) glyphOf(ch, word);
  const rnd = stream("drop:" + W);
  const letters = [...W].map((ch, i) => ({ g: heavyGlyph(ch, `${W}:${i}`), dy: ch !== " " && rnd() < 0.35 ? 1 : 0 }));
  return Array.from({ length: LETTER_ROWS }, (_, y) => letters.map(({ g, dy }) => {
    const r = y - dy;
    return r >= 0 && r < g.length ? g[r] : ".".repeat(g[0].length);
  }).join(".."));
}

/**
 * A word as a block, for a state (working, new, needs you): a filled plate with the heavy letters
 * cut out, a 2 pixel margin and rounded corners. "b" is the plate, "i" the letters.
 */
export function wordBlock(word) {
  const w = wordBare(word);
  const m = 2, W = w[0].length + 2 * m, H = w.length + 2 * m;
  const rows = Array.from({ length: H }, (_, y) => Array.from({ length: W }, (_, x) =>
    px(w, x - m, y - m) === "#" ? "i" : "b"));
  for (const [dx, dy] of [[0, 0], [1, 0], [0, 1]]) {
    rows[dy][dx] = rows[dy][W - 1 - dx] = rows[H - 1 - dy][dx] = rows[H - 1 - dy][W - 1 - dx] = ".";
  }
  return rows.map((r) => r.join(""));
}

/**
 * A sprite's file name: its kind and name, then a hash of its pixels. Herdr caches an image by its
 * path for as long as it runs, so a redrawn sprite needs a new path to show.
 */
export function spriteName(base, rows) {
  return `${base}.${hash(rows.join("|")).slice(0, 6)}`;
}

/** A short hex hash of a string (FNV-1a), for seeds that stay the same across runs. */
export function hash(text) {
  let h = 0x811c9dc5;
  for (const ch of String(text)) { h ^= ch.codePointAt(0); h = Math.imul(h, 0x01000193) >>> 0; }
  return h.toString(16).padStart(8, "0");
}

/** A small deterministic random stream from a seed string. */
export function stream(seed) {
  let h = parseInt(hash(seed), 16) || 1;
  return () => {
    h ^= h << 13; h >>>= 0; h ^= h >>> 17; h ^= h << 5; h >>>= 0;
    return h / 4294967296;
  };
}

/** Which empty pixels of a bitmap are outside it: reachable from its border without crossing a pixel. */
function outside(rows) {
  const h = rows.length, w = rows[0].length;
  const out = rows.map(() => new Array(w).fill(false));
  const todo = [];
  for (let x = 0; x < w; x++) todo.push([x, 0], [x, h - 1]);
  for (let y = 0; y < h; y++) todo.push([0, y], [w - 1, y]);
  while (todo.length) {
    const [x, y] = todo.pop();
    if (x < 0 || y < 0 || x >= w || y >= h || out[y][x] || rows[y][x] !== ".") continue;
    out[y][x] = true;
    todo.push([x + 1, y], [x - 1, y], [x, y + 1], [x, y - 1]);
  }
  return out;
}

/**
 * A bitmap as it looks in one frame of breathing: two or three pixels of its outline change, a
 * corner rounding off or a notch filling in. Holes (windows, letters) never change and the shape
 * never breaks. Frame 0 is the bitmap itself.
 */
export function boil(rows, frame, seed) {
  if (!frame) return rows;
  const h = rows.length, w = rows[0].length;
  const out = outside(rows);
  const ext = (x, y) => x < 0 || y < 0 || x >= w || y >= h || out[y][x];
  const on = (x, y) => x >= 0 && y >= 0 && x < w && y < h && rows[y][x] !== ".";
  const counts = {};
  for (const c of rows.join("")) if (c !== "." && c !== "i") counts[c] = (counts[c] ?? 0) + 1;
  const fill = Object.entries(counts).sort((a, b) => b[1] - a[1])[0]?.[0] ?? "#";
  const pairs = [[0, -1, -1, 0], [0, -1, 1, 0], [0, 1, -1, 0], [0, 1, 1, 0]];
  const cuts = [], adds = [];
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (on(x, y) && rows[y][x] !== "i") {
        // a convex corner: open on two touching sides, held on the other two
        if (pairs.some(([ax, ay, bx, by]) => ext(x + ax, y + ay) && ext(x + bx, y + by) && on(x - ax, y - ay) && on(x - bx, y - by))) cuts.push([x, y]);
      } else if (ext(x, y)) {
        // a notch: held on two touching sides
        if (pairs.some(([ax, ay, bx, by]) => on(x + ax, y + ay) && on(x + bx, y + by))) adds.push([x, y]);
      }
    }
  }
  const rnd = stream(`boil:${seed}:${frame}`);
  const pick = (list) => list.splice(Math.floor(rnd() * list.length), 1)[0];
  const grid = rows.map((r) => [...r]);
  const n = 2 + Math.floor(rnd() * 2);
  for (let k = 0; k < n && (cuts.length || adds.length); k++) {
    const fromCuts = cuts.length && (!adds.length || rnd() < 0.5);
    const p = pick(fromCuts ? cuts : adds);
    grid[p[1]][p[0]] = fromCuts ? "." : fill;
  }
  return grid.map((r) => r.join(""));
}

/** Every frame of a bitmap's breathing, frame 0 first. */
export function breathing(rows, seed, frames = FRAMES) {
  return Array.from({ length: frames }, (_, f) => boil(rows, f, seed));
}

const esc = (c) => String(c).replace(/[^#0-9a-z]/gi, "");

/** A bitmap as SVG rects, one per run of a colour in a row; `unit` units a pixel. */
export function bitmapRects(rows, x, y, unit, colours) {
  const out = [];
  rows.forEach((row, j) => {
    let i = 0;
    while (i < row.length) {
      const key = row[i];
      const colour = colours[key];
      if (key === "." || !colour) { i++; continue; }
      let end = i;
      while (end < row.length && row[end] === key) end++;
      const fill = colour === "currentColor" ? colour : esc(colour);
      out.push(`<rect x="${x + i * unit}" y="${y + j * unit}" width="${(end - i) * unit}" height="${unit}" fill="${fill}"/>`);
      i = end;
    }
  });
  return out.join("");
}

/**
 * A bitmap as a standalone SVG in currentColor, so the interface tints it with its text colour.
 * Every character but "." and "i" is drawn: on a word plate the letters stay holes.
 */
export function bitmapSvg(rows) {
  const w = rows[0].length, h = rows.length;
  const colours = {};
  for (const c of rows.join("")) if (c !== "." && c !== "i") colours[c] = "currentColor";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">${bitmapRects(rows, 0, 0, 1, colours)}</svg>\n`;
}

/** The file name a word plate is drawn to: lower case, spaces as dashes. */
export function wordSlug(word) {
  return String(word).toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
}
