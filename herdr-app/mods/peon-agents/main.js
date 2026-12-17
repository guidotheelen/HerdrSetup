// Agents in grouped or priority views; parents take their most urgent sub-agent's place.

import { View, div, image, svg } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { agents, terminals, panes, focused, spaces, run, exec, checking, theme, shared, setShared, setAgentOrder, openOverlay, closeOverlay, props, window, layout } from "herdr";
import { state as block, title as heading, count, ground, meadow, trail, quiet, selected, motion, beatFrame, earnStar } from "./kit/ui.js";

function find(node, id) {
  if (node?.id === id) return node;
  for (const child of node?.children ?? []) {
    const found = find(child, id);
    if (found) return found;
  }
  return null;
}

// The sidebar's rail goes by its width, not a flag: dragging its edge narrows it too.
const narrow = () => (find(layout(), "sidebar")?.size?.px ?? Infinity) < 160;

// To the rail (on macOS wide enough for the traffic lights), or back to the width it had.
function toggleSidebar() {
  const width = find(layout(), "sidebar")?.size?.px;
  if (!narrow()) setShared("sidebar.width", width);
  // Mods edited before the rail went by width still read the flag.
  setShared("sidebar.collapsed", !narrow());
  run("layout.resize", { id: "sidebar", px: narrow() ? (shared("sidebar.width") ?? 268) : window()?.platform === "macos" ? 76 : 44 });
}

const clean = (s) => (s ?? "").replace(/^[^\p{L}\p{N}]+/u, "").trim();

function leadPanes(all) {
  const leads = new Map();
  for (const p of all) {
    if (!p.terminal) continue;
    const current = leads.get(p.tab);
    // First agent, else first focused terminal, else first terminal in the tab.
    if (!current || (!current.program?.agent && (p.program?.agent || (!current.focused && p.focused)))) leads.set(p.tab, p);
  }
  return leads;
}

function title(tab, l) {
  const prog = l?.program?.name;
  const live = clean(l?.title);
  // clean() would strip a path's leading ~ or /: test the title with only its status glyph gone.
  const path = /^[~/]|^[A-Za-z]:\\/.test((l?.title ?? "").replace(/^[^\p{L}\p{N}~/]+/u, ""));
  const telling = live && live !== prog && !path && !live.includes("@") && live.toLowerCase() !== l?.program?.key;
  return (tab.name === prog || !tab.named) && telling ? live : tab.name;
}
const RANK = { blocked: 4, done: 3, working: 2, idle: 1 };
// A sub-agent without a pane isn't in agents(): its raw word, error counting as
// blocked. It's never done: it reports to its parent, and the parent's done is the news.
const kidStatus = (k, listed) => {
  const s = listed.get(k.address) ?? k.status;
  return s === "error" ? "blocked" : s === "done" ? "idle" : s;
};
const SORTS = [
  { id: "priority", label: "Priority", icon: "clock" },
  { id: "grouped", label: "Grouped by space", icon: "layers" },
];
const sortOf = () => SORTS.find((s) => s.id === shared("agents.sort")) ?? SORTS[0];
const SECTION = { 4: "Needs you", 3: "Done", 2: "Working", 1: "Idle" };
const SECTION_STATUS = { 4: "blocked", 3: "done", 2: "working" };
// The states that are alive on the pixel board: their plates breathe.
const ALIVE = new Set(["working", "blocked"]);

function duration(ms) {
  const m = Math.floor(ms / 60000);
  if (m < 1) return "<1m";
  if (m < 60) return `${m}m`;
  const h = Math.floor(m / 60);
  return h < 24 ? `${h}h` : `${Math.floor(h / 24)}d`;
}

// The agent's icon from the app's program table: a one-color glyph or a picture.
function icon(p, size, color) {
  if (!p?.icon) return null;
  return p.tint ? svg(p.icon).size(size).flex_none().text_color(color) : image(p.icon).w(size).h(size).flex_none();
}

// Claude agents are drawn as a critter whose animation says their state: running when
// working, hopping and waving with a red ! when blocked, cheering in sparkles when done,
// blinking, looking around and shrugging when idle. Each space has its own critter.
// Frames are made by critters/make.py into ~/.config/herdr-app/sprite/critters/<version>/<nn>/:
// 60 px for 30 pt, and s/ at 40 px for 20 pt, so the pixels stay whole on Retina.
const SPRITES = "sprite/critters/76243240"; // set by critters/make.py render
const FRAMES = { idle: 60, working: 8, blocked: 12, done: 32 }; // as in critters/make.py
const CRITTERS = 26;
const IDLE_EVERY = 2; // idle frames advance every 2nd tick: 5 per second, so a blink is quick
const MOVING = new Set(["working", "blocked", "done"]);
const isPeon = (program, app) => /claude/i.test(program?.name ?? "") || /claude/i.test(app ?? "");
const hash = (s) => [...(s ?? "")].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
// The space's critter: picked once per space (see assignCritters), else from its id.
// A stored number past the last critter (one was removed) counts as none.
const stored = (space) => { const n = (shared("critters") ?? {})[space]; return n < CRITTERS ? n : undefined; };
const critterOf = (space) => stored(space) ?? hash(space) % CRITTERS;
function peon(status, tick, size, space) {
  const state = FRAMES[status] ? status : "idle";
  const n = critterOf(space);
  // Each critter starts its loop at its own frame, so no two run or dance in step.
  const i = state === "idle" ? (Math.floor(tick / IDLE_EVERY) + n * 5) % FRAMES.idle : (tick + n * 3) % FRAMES[state];
  return stack(`${SPRITES}/${String(n).padStart(2, "0")}/${size <= 20 ? "s/" : ""}${state}`, FRAMES[state], i, size);
}
// Every frame of the loop stays mounted, stacked, and only the current one shows.
// Swapping one image's path instead made it flash empty while the next file loaded.
const stack = (base, count, shown, size) => div().relative().w(size).h(size).flex_none()
  .children(Array.from({ length: count }, (_, k) =>
    image(`${base}-${k}.png`).absolute().top(0).left(0).w(size).h(size).opacity(k === shown ? 1 : 0)));
// Gives each space without a critter the least used one, so spaces look different.
function assignCritters() {
  const map = { ...(shared("critters") ?? {}) };
  const fresh = spaces().filter((sp) => stored(sp.id) === undefined);
  for (const sp of fresh) delete map[sp.id];
  if (!fresh.length) return;
  for (const sp of fresh) {
    const used = Array(CRITTERS).fill(0);
    for (const n of Object.values(map)) if (n < CRITTERS) used[n]++;
    const start = hash(sp.id) % CRITTERS;
    let best = start;
    for (let k = 0; k < CRITTERS; k++) {
      const n = (start + k) % CRITTERS;
      if (used[n] < used[best]) best = n;
    }
    map[sp.id] = best;
  }
  setShared("critters", map);
}

// A caffeinated session keeps the Mac awake while it works: each check asks macOS's
// caffeinate for a minute more, so the hold lapses by itself once nothing works,
// or if the app quits. Sessions are kept by terminal address in shared("caffeinated").
// A skull session also keeps it awake with the lid closed, through bin/lidwake,
// whose lease runs out by itself 3 minutes after the last check. Kept in shared("lidwake").
const CAN = "mods/peon-agents/can.svg";
const SKULL = "mods/peon-agents/skull.svg";
const LIDWAKE = ["-c", '"$HOME/.local/bin/lidwake" "$0"'];
const caffeinated = () => new Set(shared("caffeinated") ?? []);
const skulled = () => new Set(shared("lidwake") ?? []);
function toggleIn(key, address) {
  const on = new Set(shared(key) ?? []);
  on.has(address) ? on.delete(address) : on.add(address);
  setShared(key, [...on]);
}
let lidwake = null;  // what lidwake was last told; null: not yet since start
function caffeinate() {
  if (checking()) return;
  // Forget sessions whose terminal is gone.
  const all = terminals();
  const prune = (key) => {
    const on = new Set(shared(key) ?? []);
    const kept = [...on].filter((addr) => !all.length || all.some((t) => t.address === addr));
    if (kept.length !== on.size) setShared(key, kept);
    return new Set(kept);
  };
  const awake = prune("caffeinated"), skull = prune("lidwake");
  const working = (set) => agents().some((a) => set.has(a.address) && a.status === "working");
  const lid = working(skull);
  if (lid || working(awake))
    exec("caffeinate", ["-i", "-t", "60"], { timeout: 65000 }).catch(() => {});
  // On renews the lease each check; off only once, also right after a start.
  if (lid || lidwake !== "off") {
    lidwake = lid ? "on" : "off";
    exec("sh", [...LIDWAKE, lidwake], { timeout: 15000 }).catch(() => {});
  }
}

export default class Agents extends View {
  init(_props, cx) {
    if (props()?.sortMenu) return;
    this.folded = new Set();
    // Each agent's last state and when it changed (ms), kept across restarts.
    this.changed = JSON.parse(localStorage.getItem("changed") ?? "{}");
    this.pendingPins = JSON.parse(localStorage.getItem("pins") ?? "[]");
    if (!this.pendingPins.length) localStorage.removeItem("pins");
    this.migratingPins = new Set();
    cx.timer.every(30000, (cx) => cx.notify());
    // The critters' clock: 10 frames a second while one moves, 5 while all are idle.
    this.frame = 0;
    cx.timer.every(100, (cx) => {
      this.frame++;
      if (this.frame % 10 === 0) assignCritters();
      if (this.frame % 450 === 1) caffeinate();
      const peons = agents().filter((a) => isPeon(a.program, a.app));
      if (motion() && (peons.some((a) => MOVING.has(a.status)) || (peons.length && this.frame % IDLE_EVERY === 0))) cx.notify();
    });
  }

  /** The kit's breathing beat, read on the critters' 100 ms clock; null when nothing may move. */
  beat() {
    return beatFrame();
  }

  toggleFold(id) {
    this.folded.has(id) ? this.folded.delete(id) : this.folded.add(id);
  }

  // Stamps agents whose state changed. Done and idle count as one: looking at a
  // finished agent turns done into idle, and looking isn't the agent doing anything.
  track(list, now) {
    let dirty = false;
    for (const a of list) {
      const s = a.status === "done" ? "idle" : a.status;
      const was = this.changed[a.address]?.s;
      if (was === s) continue;
      // A turn finished: the camp earns a star (the status bar counts them).
      if (was === "working" && s === "idle") earnStar(shared, setShared);
      this.changed[a.address] = { s, at: now };
      dirty = true;
    }
    if (!dirty) return;
    // Gone and old: the list alone is empty right after a start.
    const listed = new Set(list.map((a) => a.address));
    for (const [k, c] of Object.entries(this.changed)) if (!listed.has(k) && now - c.at > 30 * 86400000) delete this.changed[k];
    localStorage.setItem("changed", JSON.stringify(this.changed));
  }

  // Keep offline pins until their terminal returns, and keep each pending until
  // core echoes the label so a failed write doesn't erase the old pin.
  migratePins(all) {
    const listed = new Map(all.filter((t) => t.state === "live").map((t) => [t.address, t]));
    const pending = this.pendingPins.filter((address) => {
      const terminal = listed.get(address);
      if (!terminal) return true;
      if (terminal.labels?.["herdr.pinned"]) return false;
      if (!this.migratingPins.has(address)) {
        this.migratingPins.add(address);
        run("terminal.pin", { terminal: address, pinned: true });
      }
      return true;
    });
    if (pending.length === this.pendingPins.length) return;
    this.pendingPins = pending;
    if (pending.length) localStorage.setItem("pins", JSON.stringify(pending));
    else localStorage.removeItem("pins");
  }

  since(a) {
    return this.changed[a.address]?.at ?? 0;
  }

  rank(a) {
    return RANK[a.status] ?? 0;
  }

  sortMenu(t) {
    const on = sortOf().id;
    return v_flex()
      .w_full()
      .p(5)
      .bg(t.popover)
      .text_size(12.8)
      .child(div().px(8).pt(4).pb(6).text_size(11).text_color(t.dim).child("Sort agents"))
      .children(SORTS.map((s) => h_flex()
        .id(`sort-${s.id}`)
        .h(31)
        .px(8)
        .gap(9)
        
        .items_center()
        .text_color(t.foreground)
        .hover((el) => el.bg(t.hover))
        .on_click(() => {
          setShared("agents.sort", s.id);
          closeOverlay(props().overlay);
        })
        .child(svg(`sprite/px/${s.icon}.svg`).size(12).flex_none().text_color(t.muted))
        .child(div().flex_1().child(s.label))
        .when(s.id === on, (el) => el.child(svg("sprite/px/check.svg").size(12).flex_none().text_color(t.foreground)))));
  }

  peek(addr) {
    run("terminal.peek", { terminal: addr });
  }

  // Live sub-agents of `addr`, depth first, each with the tree lines in front of it.
  tree(all, addr, lead = []) {
    const kids = all.filter((k) => k.parent === addr && k.state === "live");
    return kids.flatMap((k, i) => {
      const last = i === kids.length - 1;
      return [
        { t: k, lines: [...lead, last ? "└" : "├"] },
        ...this.tree(all, k.address, [...lead, last ? "" : "│"]),
      ];
    });
  }

  subRow(t, s, shown, compact) {
    const k = s.t;
    const st = kidStatus(k, this.listed);
    const peonSub = isPeon(k.program, null);
    const pic = peonSub ? peon(st, this.frame, 20, k.labels?.["herdr.space"]) : icon(k.program, 14, t.foreground);
    const on = k.address === shown;
    return h_flex()
      .id(`sub-${k.address}`)
      .pl(39)
      .pr(8)
      
      .h(26)
      .flex_none()
      .gap(0)
      .items_center()
      .text_size(12.5)
      .when(on, (el) => el.bg(t.raised))
      .hover((s) => s.bg(t.hover))
      .on_click(() => (this.listed.has(k.address) ? run("pane.focus", { terminal: k.address }) : this.peek(k.address)))
      .children(s.lines.map(l => div().self_start().mt(-4).w(9).h(17).mr(4).flex_none()
        .when(Boolean(l), el => el.border_l(1.5).border_color(t.input))
        .when(l === "└" || l === "├", el => el.border_b(1.5).rounded_bl(6))))
      .when(Boolean(pic), el => el.child(div().mr(8).child(pic)))
      .child(div().flex_1().truncate().text_color(on ? t.foreground : t.muted).child(k.name || k.template || k.program?.name || k.address))
      .child(this.status(t, { status: st, peon: peonSub }, compact));
  }

  // compact: a ! for blocked where a header already says "Needs you".
  status(t, a, compact = false) {
    const color = t[a.status] ?? t.dim;
    // A peon shows its own state; only "Needs you" keeps its words.
    if (a.peon && a.status !== "blocked") return div().flex_none();
    // Working: a torch that flickers, 4 frames on the critters' clock, all mounted (see stack).
    if (a.status === "working") return div().relative().size(12).mx(1).flex_none().text_color(t.working)
      .children([0, 1, 2, 3].map((k) => svg(`sprite/px/torch-${k}.svg`).absolute().top(0).left(0).size(12)
        .opacity(k === Math.floor(this.frame / 2) % 4 ? 1 : 0)));
    if (a.status === "blocked" && compact) return div().size(14).flex_none().bg(t.blocked + "26").text_size(10.5).font_bold().text_color(t.blocked).flex().items_center().justify_center().child("!");
    if (a.status === "blocked") return div().flex_none().child(block("NEEDS YOU", { tone: t.blocked, beat: this.beat(), px: 1 }));
    // Idle: a ring; done: a dot.
    if (a.status === "idle") return div().size(7).mx(3).flex_none().border(1.5).border_color(t.idle ?? t.dim);
    return div().size(7).mx(3).flex_none().bg(a.status === "done" ? color : t.dim + "00");
  }

  render(cx) {
    const t = theme();
    if (props()?.sortMenu) return this.sortMenu(t);
    const collapsed = narrow();
    const sort = sortOf();
    let list = agents();
    this.listed = new Map(list.map((a) => [a.address, a.status]));
    const all = terminals();
    this.migratePins(all);
    const shown = focused()?.agent;
    const now = Date.now();
    this.track(list, now);
    // Each agent's sub-agent tree, built once per render: three places below use it.
    const trees = new Map();
    const treeOf = (addr) => {
      if (!trees.has(addr)) trees.set(addr, this.tree(all, addr));
      return trees.get(addr);
    };
    // A kept sub-agent (one with a pane) is in agents() too: where a tree shows
    // it, it gets no row of its own, unless it's pinned.
    const nested = new Set(collapsed ? [] : list.flatMap((a) => treeOf(a.address).map((s) => s.t.address)));
    list = list.filter((a) => a.pinned || !nested.has(a.address));
    const tabCounts = new Map();
    for (const a of list) tabCounts.set(a.tab, (tabCounts.get(a.tab) ?? 0) + 1);
    const byPriority = sort.id === "priority";
    const urgency = new Map(list.map((a) => [a.address, Math.max(this.rank(a), ...treeOf(a.address).map((s) => RANK[kidStatus(s.t, this.listed)] ?? 0))]));
    const rankOf = (a) => urgency.get(a.address);
    if (byPriority) list = [...list].sort((x, y) => rankOf(y) - rankOf(x) || this.since(y) - this.since(x) || y.seq - x.seq);
    const pinned = list.filter((a) => a.pinned);
    const rest = list.filter((a) => !a.pinned);
    list = [...pinned, ...rest];
    const order = list.map((a) => a.address).join("\n");
    if (order !== this.order) { this.order = order; setAgentOrder(list.map((a) => a.address)); }

    const withKids = (a, i) => {
      const subs = collapsed ? [] : treeOf(a.address);
      const r = row(a, i, subs);
      if (this.folded.has(a.address)) return [r];
      return [r, ...subs.map((s) => this.subRow(t, s, shown, byPriority))];
    };

    // The fold chevron; folded, the count too, colored by the most urgent one.
    const fold = (a, subs) => {
      const sts = subs.map((s) => kidStatus(s.t, this.listed));
      const top = sts.reduce((m, s) => ((RANK[s] ?? 0) > (RANK[m] ?? 0) ? s : m), null);
      const open = !this.folded.has(a.address);
      return div()
        .id(`fold-${a.address}`)
        .h(18)
        .px(3)
        .gap(3)
        .flex()
        .items_center()
        
        .text_size(11)
        .text_color(open ? t.dim : (t[top] ?? t.dim))
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .on_click((_e, cx) => {
          cx.stop_propagation();
          this.toggleFold(a.address);
          cx.notify();
        })
        .child(svg(`sprite/px/chevron-${open ? "down" : "right"}.svg`).size(12).flex_none())
        .when(!open, (el) => el.child(String(subs.length)));
    };

    // A row reads "space \u00b7 detail": the detail is a tab someone named or the
    // agent's own title, never an automatic tab number unless two rows would
    // otherwise read the same.
    // Read the pane snapshot once: every host read copies the whole list into JS.
    const leads = leadPanes(panes());
    const tabs = new Map(spaces().flatMap(s => s.tabs).map(tab => [tab.id, tab]));
    const labels = new Map(list.map(a => {
      const tab = tabs.get(a.tab);
      const many = tabCounts.get(a.tab) > 1;
      return [a.address, tab ? title(many ? { ...tab, named: false } : tab, many ? a : leads.get(a.tab)) : (a.title || a.program?.name || "")];
    }));
    const label = (a) => labels.get(a.address);
    const detail = new Map(list.map(a => [a.address, /^\d+$/.test(label(a)) ? null : label(a)]));
    const seen = {};
    for (const a of list) { const k = `${a.space_name}\u0000${detail.get(a.address) ?? ""}`; seen[k] = (seen[k] ?? 0) + 1; }
    for (const a of list) {
      if (detail.get(a.address) == null && seen[`${a.space_name}\u0000`] > 1) detail.set(a.address, label(a));
    }

    const row = (a, i, subs = []) => {
      const peonRow = isPeon(a.program, a.app);
      const pic = peonRow ? peon(a.status, this.frame, 30, a.space) : icon(a.program, 16, t.foreground);
      const more = detail.get(a.address);
      // An agent on another machine (`vps/t7`) says which.
      const machine = a.address.includes("/") ? a.address.split("/")[0] : null;
      if (collapsed) {
        return h_flex()
          .id(`ag-${a.address}`)
          .h(26)
          .px(8)
          .flex_none()
          .items_center()
          .gap(4)
          .hover((s) => s.bg(t.hover))
          .on_click(() => run("pane.focus", { pane: a.pane }))
          .child(div().flex_1().min_w(0).whitespace_nowrap().text_right().text_color(t.muted).child(String(i + 1)))
          .child(peonRow
            ? h_flex().w(22).flex_none().items_center().justify_center().child(peon(a.status, this.frame, 20, a.space))
            : h_flex().w(14).flex_none().items_center().justify_center().child(this.status(t, a, true)));
      }
      const when = this.since(a);
      const idle = a.status === "idle" && !a.focused;
      const isPinned = a.pinned;
      const awake = caffeinated().has(a.address);
      const can = div()
        .id(`can-${a.address}`)
        .flex_none()
        .ml(-6)
        .p(1)
        
        .text_color(awake ? (t.working ?? t.foreground) : t.dim)
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(awake ? (t.working ?? t.foreground) : t.foreground))
        .tooltip(awake ? "Caffeinated: the Mac stays awake while it works. Click to decaf" : "Caffeinate: keep the Mac awake while it works")
        .on_click((_e, cx) => {
          cx.stop_propagation();
          toggleIn("caffeinated", a.address);
          caffeinate();
          cx.notify();
        })
        .child(svg(CAN).w(10.5).h(15));  // 1.5 pt a pixel: 3 whole px on Retina
      const lid = skulled().has(a.address);
      const skull = div()
        .id(`skull-${a.address}`)
        .flex_none()
        .ml(-8)
        .p(1)
        
        .text_color(lid ? (t.blocked ?? t.foreground) : t.dim)
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(lid ? (t.blocked ?? t.foreground) : t.foreground))
        .tooltip(lid ? "Lid closed is fine: the Mac keeps going until it is done. Click to let it sleep" : "Close the lid and keep going until it is done")
        .on_click((_e, cx) => {
          cx.stop_propagation();
          toggleIn("lidwake", a.address);
          caffeinate();
          cx.notify();
        })
        .child(svg(SKULL).w(10.5).h(15));
      const pin = div()
        .id(`pin-${a.address}`)
        .flex_none()
        .p(2)
        
        .text_color(t.dim)
        .cursor_pointer()
        .hover((s) => s.bg(t.hover).text_color(t.foreground))
        .tooltip(isPinned ? "Unpin" : "Pin to the top")
        .on_click((_e, cx) => {
          cx.stop_propagation();
          run("terminal.pin", { terminal: a.address, pinned: !isPinned });
          // The row moves away from under the pointer, and no hover-out comes.
          this.hovered = null;
          cx.notify();
        })
        .child(svg(`sprite/px/${isPinned ? "pin-off" : "pin"}.svg`).size(12));
      // Under a space header the space goes without saying; an automatic tab number says nothing.
      // Without a space header above (priority, pinned) the row names its space.
      const full = byPriority || isPinned;
      const name = full ? a.space_name || label(a) : more ?? (/^\d+$/.test(label(a)) ? a.program?.name || label(a) : label(a));
      return h_flex()
        .id(`ag-${a.address}`)
        .px(8)
        .h(30)
        .flex_none()
        
        .items_center()
        .gap(9)
        .when(a.focused, (el) => selected(el, { t, ground: t.chrome }))
        .cursor_pointer()
        .hover((s) => s.bg(t.hover))
        .on_hover((on, cx) => {
          if (on) this.hovered = a.address;
          else if (this.hovered === a.address) this.hovered = null;
          cx.notify();
        })
        .on_click(() => run("pane.focus", { pane: a.pane }))
        .when(Boolean(pic), el => el.child(div().id(`agent-fold-${a.address}`)
          .when(subs.length > 0, el => el.on_click((_e, cx) => {
            cx.stop_propagation();
            this.toggleFold(a.address);
            cx.notify();
          })).child(pic)))
        .when(peonRow && (awake || this.hovered === a.address), el => el.child(can))
        .when(peonRow && (lid || this.hovered === a.address), el => el.child(skull))
        .child(h_flex().flex_1().min_w(0).gap(5).items_center()
          .child(div().min_w(0).max_w(full && more ? 120 : 200).truncate().text_color(idle ? t.muted : t.foreground).child(name))
          .when(full && Boolean(more), el => el.child(div().flex_1().min_w(0).truncate().text_color(t.dim).child(`\u00b7 ${more}`))))
        .when(Boolean(machine), el => el.child(div().text_size(10).text_color(t.dim).child(machine)))
        .when(subs.length > 0, el => el.child(fold(a, subs)))
        .when(this.hovered === a.address, el => el.child(pin))
        .when(this.hovered !== a.address && Boolean(when), el => el.child(div().flex_none().text_size(11).text_color(t.dim).child(duration(now - when))))
        .child(this.status(t, { ...a, peon: peonRow }, byPriority && !isPinned));
    };

    // Groups in list order: spaces (grouped) or priority sections. Agents of a
    // space are next to each other in agents(), so neighbours make a group.
    const groups = pinned.length ? [{ id: "pinned", label: "Pinned", status: null, members: pinned }] : [];
    for (const a of rest) {
      const r = rankOf(a) || RANK.idle;
      const id = byPriority ? `sec-${r}` : `sp-${a.space}`;
      if (groups.at(-1)?.id === id) groups.at(-1).members.push(a);
      else groups.push({ id, label: byPriority ? SECTION[r] : a.space_name || "", status: byPriority ? SECTION_STATUS[r] : null, members: [a] });
    }

    // A group's header; it folds the group. Folded, it says how many and the most urgent state.
    const header = (g) => {
      const open = !this.folded.has(g.id);
      const top = g.members.reduce((m, a) => ((RANK[a.status] ?? 0) > (RANK[m] ?? 0) ? a.status : m), null);
      return h_flex()
        .id(g.id)
        .px(8)
        .pt(8)
        .h(30)
        .flex_none()
        .gap(6)
        .items_center()
        .text_size(11)
        .font_medium()
        .cursor_pointer()
        .hover((s) => s.text_color(t.foreground))
        .on_click((_e, cx) => {
          this.toggleFold(g.id);
          cx.notify();
        })
        // A state is one of the board's words, a block; a space keeps its own name as text.
        .child(byPriority
          ? block(g.label, { tone: t[g.status] ?? quiet(t.muted, t.chrome, 0.4), beat: ALIVE.has(g.status) ? this.beat() : null })
          : div().truncate().text_color(t[g.status] ?? t.dim).child(g.label))
        .when(byPriority || !open, (el) => el.child(count(g.members.length, { color: t.dim })))
        .child(div().flex_1())
        .when(!open, (el) => el
          .when(!byPriority && top && top !== "idle", (el) => el.child(this.status(t, { status: top }, true)))
          .child(svg("sprite/px/chevron-right.svg").size(12).flex_none().text_color(t.dim)));
    };
    const rows = collapsed
      ? list.flatMap(withKids)
      : groups.flatMap((g) => [header(g), ...(this.folded.has(g.id) ? [] : g.members.flatMap(withKids))]);

    // The agents' camp: ground under it, a hand-drawn path from the spaces above, and a meadow
    // growing along the bottom, behind the list.
    const ground0 = t.chrome;
    return v_flex()
      .size_full()
      .min_h(0)
      .bg(ground0)
      .relative()
      .overflow_hidden()
      .text_size(13)
      .child(ground(2, { ground: ground0 }))
      .when(!collapsed, (el) => el.child(meadow({ ground: ground0, bottom: 4 })))
      .child(div().absolute().top(0).left(0).right(0).child(trail({ ground: ground0 })))
      .when(!collapsed, (el) =>
        el.child(
          h_flex()
            .px(16)
            .h(41)
            .pt(14)
            .pb(5)
            .flex_none()
            .items_center()
            .justify_between()
            .child(h_flex().gap(8).items_end().child(heading("AGENTS", { color: t.foreground })).child(count(list.length, { color: t.dim })))
            .child(
              div()
                .id("ag-sort")
                .text_size(11)
                .text_color(t.dim)
                .hover((s) => s.text_color(t.foreground))
                .on_click(() => openOverlay({ mod: "peon-agents", kind: "popup", width: 200, height: 140, props: { sortMenu: true } }))
                .tooltip(`Sort agents: ${sort.label}`)
                .child(svg(`sprite/px/${sort.icon}.svg`).size(12)),
            ),
        ),
      )
      .when(list.length === 0 && !collapsed, (el) =>
        el.child(div().px(12).text_size(12).text_color(t.dim).child("No agent status yet. Agents show up here when they report their status. Older versions and agents inside tmux may not.")),
      )
      .child(v_flex().id("ag-list").flex_1().min_h(0).px(collapsed ? 0 : 8).overflow_y_scrollbar().mode("always").children(rows))
      .when(collapsed, (el) =>
        el.child(
          h_flex()
            .h(28)
            .items_center()
            .justify_center()
            .child(
              div()
                .id("collapse")
                .text_size(13)
                .text_color(t.dim)
                .hover((s) => s.text_color(t.foreground))
                .on_click(toggleSidebar)
                .child("»"),
            ),
        ),
      );
  }
}
