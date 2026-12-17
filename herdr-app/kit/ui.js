// The pixel kit's components: the whole camp is one level map, and every mod builds its part of it
// from these, so nothing styles pixels by hand. Every mod gets its own copy in kit/ (install.sh);
// import it as "./kit/ui.js". The sprites and their manifest are drawn by critters/kit.mjs.
//
//   import { title, state, rule, count, pointer, check, button, box, ground, meadow, trail, meter, Beat } from "./kit/ui.js";
//   this.beat = new Beat(cx, () => anyoneWorking());          // in init: one clock for the mod
//   title("AGENTS", { color: t.foreground })                   // a thing: bare letters
//   state("WORKING", { tone: t.working, beat: this.beat.frame }) // a state: a block, breathing
//   rule("INBOX", "EMPTY", { noun: t.foreground, tone: t.done })  // a sentence: INBOX IS EMPTY
//
// The rules the kit keeps: things are bare letters, states are blocks, an inactive thing is its
// own colour gone quiet (never grey), every object is one flat colour, ground is masses, paths are
// light dashes, props fill the empty places, and only what is alive breathes, gently (a few
// outline pixels a beat). Names and running text stay in Pixel Operator, so they stay readable.
import { div, svg } from "gpui-kit";
import { layoutOptions, window as appWindow, theme } from "herdr";
import { FRAMES, BEAT, wordSlug } from "./pixel.js";
import { MANIFEST } from "./manifest.js";
import { GROUND, MEADOW, PATH, EDGE } from "./sizes.js";

/** One kit pixel in points: 1.5 is 3 whole device pixels on Retina; a block is then 22 pt high. */
export const PX = 1.5;
/** The smaller size, for words inside a row: 1 point a pixel, 2 device pixels. */
export const PX_SMALL = 1;

const KIT = "sprite/kit";

// ---------- colour ----------

const rgb = (c) => [1, 3, 5].map((i) => parseInt(String(c).slice(i, i + 2), 16));
const isHex = (c) => /^#[0-9a-f]{6}/i.test(String(c));
const quieted = new Map();

/** A colour gone quiet: the same hue, sunk into `ground` by `amount`. Inactive, not grey. */
export function quiet(color, ground, amount = 0.5) {
  const key = `${color}|${ground}|${amount}`;
  let out = quieted.get(key);
  if (out === undefined) {
    if (!isHex(color) || !isHex(ground)) out = color;
    else {
      const a = rgb(color), b = rgb(ground);
      out = "#" + a.map((v, i) => Math.round(v * (1 - amount) + b[i] * amount).toString(16).padStart(2, "0")).join("");
    }
    quieted.set(key, out);
  }
  return out;
}

/** The shade under a raised thing (a button, a dialog box): its colour, darker. */
export const shade = (color) => quiet(color, "#000000", 0.45);

// ---------- motion ----------

// Motion and the window's visibility are host calls: asked once a beat, shared by every caller.
let asked = { at: -1, motion: true, visible: true };
function host() {
  const at = Math.floor(Date.now() / BEAT);
  if (asked.at !== at) {
    let m = true, v = true;
    try { m = layoutOptions()?.motion !== false; } catch { /* no layout during checks */ }
    try { v = appWindow()?.visible !== false; } catch { /* no window during checks */ }
    asked = { at, motion: m, visible: v };
  }
  return asked;
}

/** False when the layout's Motion option is off: then nothing breathes. */
export const motion = () => host().motion;

/** The beat number every mod breathes on (the wall clock), or null when nothing may move. */
export function beatFrame(ms = BEAT) {
  const h = host();
  return h.motion && h.visible ? Math.floor(Date.now() / ms) : null;
}

/**
 * The kit's clock. It redraws its view once a beat, but only while `alive()` is true, the window
 * is visible and Motion is on; an idle camp doesn't redraw at all. Read `frame` in render: it is
 * worked out once a beat, and null means hold still.
 */
export class Beat {
  constructor(cx, alive = () => true, ms = BEAT) {
    this.ms = ms;
    this.alive = alive;
    this.frame = null;
    cx.timer.every(ms, (cx) => {
      const was = this.frame;
      this.frame = this.alive() ? beatFrame(ms) : null;
      // Redraw while breathing, and once more when it stops, so it comes to rest on frame 0.
      if (this.frame != null || was != null) cx.notify();
    });
  }
}

// ---------- drawn things ----------

/** A sprite from sprite/kit in breathing frames, stacked so switching never waits on a load. */
function frames(base, { color, beat = null, px = PX } = {}) {
  const { name, cols, rows } = MANIFEST[base], w = cols * px, h = rows * px;
  const n = beat == null ? 1 : FRAMES;
  const shown = n === 1 ? 0 : beat % FRAMES;
  const el = div().relative().w(w).h(h).flex_none();
  return (color ? el.text_color(color) : el).children(Array.from({ length: n }, (_, k) =>
    svg(`${KIT}/${name}-${k}.svg`).absolute().top(0).left(0).w(w).h(h).opacity(k === shown ? 1 : 0)));
}

const asText = (word, color) => div().flex_none().text_size(11).font_semibold().text_color(color).child(String(word));

/**
 * A state as a block: a plate tinted `tone`, the letters cut out so the ground shows through.
 * Pass `beat` to let it breathe. A word without drawn sprites (words.js) shows as bold text.
 */
export function state(word, { tone, beat = null, px = PX } = {}) {
  const base = `word-${wordSlug(word)}`;
  return MANIFEST[base] ? frames(base, { color: tone, beat, px }) : asText(word, tone);
}

/** A thing as bare letters: a title, a noun. Same rules as state(). */
export function title(word, { color, beat = null, px = PX } = {}) {
  const base = `bare-${wordSlug(word)}`;
  return MANIFEST[base] ? frames(base, { color, beat, px }) : asText(word, color);
}

/** A rule, the game's sentence: a thing, IS, and a state. IS is the noun's colour, a little quiet. */
export function rule(thing, what, { noun, tone, ground = "#000000", beat = null, px = PX, gap = 8, op = "IS", and = null } = {}) {
  // `op`: IS or HAS. `and`: a second state, { word, tone }, joined with AND (HERDR IS YOU AND WIN).
  return div().flex().flex_row().items_center().gap(gap).flex_none()
    .child(title(thing, { color: noun, px }))
    .child(verb(op, { color: noun, ground, px }))
    .child(state(what, { tone, beat, px }))
    .when(Boolean(and), (el) => el.child(verb("AND", { color: noun, ground, px })).child(state(and.word, { tone: and.tone, px })));
}

/** A rule's joining word (IS, HAS, AND) in the noun's colour gone quiet, for a sentence whose noun is a name in plain text. */
export function verb(word = "IS", { color, ground = "#000000", px = PX } = {}) {
  return title(word, { color: quiet(color, ground, 0.25), px });
}

/** A number in heavy digits, for counts beside a title or a state. */
export function count(n, { color, px = PX_SMALL } = {}) {
  const digits = String(Math.max(0, Math.floor(Number(n) || 0)));
  return div().flex().flex_row().gap(2 * px).items_end().flex_none()
    .children([...digits].map((d) => frames(`digit-${d}`, { color, px })));
}

/** One of the board's objects (house, chest, cart, portal), one flat colour, breathing when given a beat. */
export const object = (name, { color, beat = null, px = PX } = {}) => frames(`obj-${name}`, { color, beat, px });

/** One prop (sprout, tuft, flower, mushroom, pebble). */
export const prop = (name, { color, beat = null, px = PX } = {}) => frames(`prop-${name}`, { color, beat, px });

/** One of the interface's own sprites (pointer, checkOn, checkOff, heart, star, flag, cellOn, cellOff). */
export const icon = (name, { color, beat = null, px = PX } = {}) => frames(`ui-${name}`, { color, beat, px });

/** The pointer that marks the selected row, like a cursor on a level map; it breathes when given a beat. */
export const pointer = (o = {}) => icon("pointer", { px: PX_SMALL * 2, ...o });

/** A checkbox: open, or ticked in the tone. */
export const check = (on, { color, tone, px = PX_SMALL * 2 } = {}) => icon(on ? "checkOn" : "checkOff", { color: on ? (tone ?? color) : color, px });

/**
 * A meter of `cells` cells, `fraction` of them full. Full cells in `tone`, empty in `empty`.
 * For usage and progress: one flat block per cell, no gradient.
 */
export function meter(fraction, { tone, empty, cells = 8, px = PX_SMALL * 2 } = {}) {
  const full = Math.round(Math.max(0, Math.min(1, fraction)) * cells);
  return div().flex().flex_row().gap(px).flex_none()
    .children(Array.from({ length: cells }, (_, i) => icon(i < full ? "cellOn" : "cellOff", { color: i < full ? tone : empty, px })));
}

// A git status letter (as git status --porcelain gives it) as a state, in the Plan board's words.
const GIT = { A: ["NEW", "done"], D: ["REMOVED", "blocked"], U: ["BLOCKED", "blocked"], M: ["CHANGED", "working"] };

/** A file's git state as a small block: NEW, CHANGED, REMOVED or BLOCKED (a conflict). */
export function gitState(mark, t = theme()) {
  const [word, role] = GIT[mark] ?? GIT.M;
  return state(word, { tone: t[role], px: PX_SMALL });
}

// ---------- the game ----------

/** Today, as the key the day's stars are kept under. */
const today = () => new Date().toISOString().slice(0, 10);

/**
 * The stars earned today, one for every agent that finished a turn: { n, at } with `at` the
 * last one's time (ms). Kept in shared state, so every mod sees them and they last a restart.
 */
export function stars(shared) {
  const s = shared("camp.stars");
  return s?.day === today() ? s : { day: today(), n: 0, at: 0 };
}

/** Earns a star: the agents list calls this when an agent goes from working to done. */
export function earnStar(shared, setShared) {
  const s = stars(shared);
  setShared("camp.stars", { day: s.day, n: s.n + 1, at: Date.now() });
}

// ---------- the level ----------

/** A still kit sprite's file, by its plain name (the file is named by its pixels; see MANIFEST). */
const still = (base) => `${KIT}/${MANIFEST[base]?.name ?? base}.svg`;

/**
 * Ground under a panel: a level's floor, a square grid a shade off `ground`. Put it as the first child of a relative(), overflow_hidden() element. `seed`
 * picks the first tile.
 */
export function ground(seed = 0, { ground: under, color, px = PX, across = 5, down = 2 } = {}) {
  const fg = theme().foreground;
  const c = color ?? (under ? quiet(fg, under, 0.93) : fg);
  // The tiles repeat across and down, each the next seed, so a wide pane is covered without a seam
  // showing; repeating one small texture costs far less than drawing one huge one.
  const w = GROUND.w * px, h = GROUND.h * px, n = GROUND.seeds.length, s0 = Math.abs(Number(seed) || 0);
  const tiles = [];
  for (let y = 0; y < down; y++) for (let x = 0; x < across; x++) {
    const k = (s0 + x + y) % n;
    const at = (el) => el.absolute().top(y * h).left(x * w).w(w).h(h);
    tiles.push(at(svg(still(`ground-${k}`))).text_color(c));
  }
  return div().absolute().top(0).left(0).w(w * across).h(h * down).children(tiles);
}

/** The meadow's colours on `ground`: leaves, petals, caps and stones, all gone quiet. */
export function meadowColors(t, under) {
  return {
    leaf: quiet(t.done, under, 0.55), petal: quiet(t.ansi13 ?? t.accent, under, 0.55),
    cap: quiet(t.blocked, under, 0.6), stone: quiet(t.dim, under, 0.45),
  };
}

/**
 * A meadow along the bottom of a panel: patches of props in their tones (leaf, petal, cap, stone),
 * still, quiet. `colors` maps a tone to its colour (default: meadowColors on `ground`).
 */
export function meadow({ ground: under, colors, px = PX, bottom = 0 } = {}) {
  const c = colors ?? meadowColors(theme(), under);
  return div().absolute().left(0).bottom(bottom).w(MEADOW.w * px).h(MEADOW.h * px)
    .children(MEADOW.tones.filter((tone) => c[tone]).map((tone) =>
      svg(still(`meadow-${tone}`)).absolute().top(0).left(0).w(MEADOW.w * px).h(MEADOW.h * px).text_color(c[tone])));
}

/**
 * A path between two parts of the map, dashed by hand: a divider. Horizontal unless `vertical`.
 * Its colour is the foreground gone quiet on `ground`, unless `color` is given; `inset` is the
 * margin on both ends.
 */
export function trail({ ground: under, color, vertical = false, inset = 0, px = PX_SMALL } = {}) {
  const c = color ?? quiet(theme().foreground, under, 0.6);
  const long = PATH.length * px, thick = (PATH.thick + 1) * px; // handPath wanders over one more pixel
  const holder = div().flex_none().overflow_hidden().relative();
  const line = svg(still(`path-${vertical ? "v" : "h"}`)).absolute().top(0).left(0).text_color(c);
  const el = vertical
    ? holder.w(thick).h_full().child(line.w(thick).h(long))
    : holder.h(thick).w_full().child(line.w(long).h(thick));
  return inset ? div().flex_none().when(vertical, (e) => e.h_full().py(inset)).when(!vertical, (e) => e.w_full().px(inset)).child(el) : el;
}

// ---------- frames and controls ----------

/**
 * One side of a hand-drawn frame (top, bottom, left or right), filling a thin layout block: a
 * dashed line along the block's inner edge, the side that faces what it frames.
 */
export function edge(side, { color, px = PX_SMALL * 2 } = {}) {
  const long = EDGE.length * px, thick = (EDGE.thick + 1) * px, along = side === "top" || side === "bottom";
  let line = svg(still(`edge-${side}`)).absolute().text_color(color);
  line = along ? line.w(long).h(thick).left(0) : line.w(thick).h(long).top(0);
  line = side === "top" ? line.bottom(0) : side === "bottom" ? line.top(0) : side === "left" ? line.right(0) : line.left(0);
  return div().size_full().relative().overflow_hidden().child(line);
}

/**
 * Clips an element's four corners by one block: four squares in `ground`, the colour around it.
 * The element must be relative() and have no border (GPUI puts corners inside a border).
 */
export function notch(el, ground, px = PX * 2) {
  const corner = (v, h) => div().absolute()[v](0)[h](0).size(px).bg(ground);
  return el.child(corner("top", "left")).child(corner("top", "right")).child(corner("bottom", "left")).child(corner("bottom", "right"));
}

/**
 * The selected row: raised, with the pointer in its left margin. With `ground`, its corners are
 * clipped too. `left` moves the pointer (and the row's text after it).
 */
export function selected(el, { t = theme(), ground, color, beat = null, left = 6 } = {}) {
  const row = el.relative().bg(t.selected).pl(left + 18)
    .child(div().absolute().left(left).top(0).bottom(0).flex().items_center().child(pointer({ color: color ?? t.accent, beat })));
  return ground ? notch(row, ground) : row;
}

/** A dialog box's frame around `el`: 2 pt in `frame`, heavier along the bottom. */
export const framed = (el, frame) => el.bg(frame).pt(2).px(2).pb(4);

/**
 * A dialog box, the kind a game puts its text in: a raised panel in `fill`, framed in `frame`, with
 * clipped corners. `inner` fills the panel; the frame is built from nested blocks, not a border,
 * so the corners stay clean.
 */
export function box(id, { fill, frame, ground, inner = (el) => el, pad = 8 } = {}) {
  const content = inner(div().relative().w_full().bg(fill).px(pad).py(pad - 2));
  return notch(framed(div().id(id).relative().w_full(), frame).child(content), ground, 3);
}

/**
 * A game button: a block in `tone` with its label (and an `icon` path before it), a darker lip
 * underneath that it sinks into while pressed, and clipped corners when `ground` is given.
 * A disabled button is drawn quiet and ignores clicks. `onClick(event, cx)` runs on click.
 */
export function button(id, label, { tone, text, ground, onClick, enabled = true, icon: iconPath = null, h = 24, size = 12.5, px: padX = 12 } = {}) {
  const lip = shade(tone);
  let face = div().relative().flex().flex_row().gap(6).items_center().justify_center().h(h).px(padX).max_w(260)
    .bg(tone).text_color(text).text_size(size).font_semibold();
  if (iconPath) face = face.child(svg(iconPath).size(12).flex_none());
  face = face.child(div().truncate().child(label));
  let el = div().id(id).relative().flex_none().bg(lip).pb(3).child(face);
  if (enabled) {
    el = el.cursor_pointer().hover((s) => s.opacity(0.92)).active((s) => s.pb(1).mt(2))
      .on_mouse_down("left", (_e, cx) => cx.stop_propagation());
    if (onClick) el = el.on_click((e, cx) => onClick(e, cx));
  }
  return ground ? notch(el, ground, 3) : el;
}
