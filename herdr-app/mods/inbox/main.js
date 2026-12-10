// Inbox: every Herdr session's updates in one list, always in the sidebar.
// Sessions write one JSON file per message to ~/.herdr/inbox/ (`inbox post`, and the
// Claude Code Stop hook `inbox hook-stop`, which keeps one message per session).
// A click on a message goes to its session's terminal; a chip opens its link or report.

import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import * as fs from "fs/promises";
import { agents, spaces, shared, terminals, focused, run, exec, theme, home, readTextFile, writeTextFile, watchFolder } from "herdr";

const ICONS = "mods/inbox";
const KINDS = {
  question: { icon: "question", label: "Question", color: "blocked", needs: true },
  review: { icon: "review", label: "Review", color: "accent", needs: true },
  blocked: { icon: "blocked", label: "Blocked", color: "blocked", needs: true },
  done: { icon: "done", label: "Done", color: "done", needs: false },
  update: { icon: "update", label: "Update", color: "muted", needs: false },
};
const kindOf = (m) => KINDS[m.kind] ?? KINDS.update;
// Only the first sentence: "Merged. CI is green and…" shows as "Merged". A full stop inside
// a word or number (v0.1.113, PR.md) doesn't end it; clicking the card shows the rest.
const firstSentence = (text) => (text ?? "").split(/(?<=[.!?;:])\s+/)[0].replace(/[.;:]$/, "");
const UPDATES_SHOWN = 25;
// A working Claude agent runs as its space's critter (see peon-agents and critters/make.py).
const SPRITES = "sprite/critters/47bc12b5"; // set by critters/make.py render
const CRITTERS = 13;
const hash = (s) => [...(s ?? "")].reduce((h, c) => (h * 31 + c.charCodeAt(0)) >>> 0, 7);
const critterOf = (space) => (shared("critters") ?? {})[space] ?? hash(space) % CRITTERS;
// All 8 running frames stay mounted and only the current one shows: swapping one image's
// path made it flash empty while the next file loaded.
const running = (n, shown) => div().relative().w(20).h(20).flex_none()
  .children(Array.from({ length: 8 }, (_, k) =>
    image(`${SPRITES}/${String(n).padStart(2, "0")}/s/working-${k}.png`).absolute().top(0).left(0).w(20).h(20).opacity(k === shown ? 1 : 0)));

// A short name for a link: "PR #3817", "work item 24955", "run 8812", else the host.
const linkLabel = (url) => {
  const pr = url.match(/\/pull(?:request)?s?\/(\d+)/);
  if (pr) return `PR #${pr[1]}`;
  const wi = url.match(/_workitems\/edit\/(\d+)/);
  if (wi) return `work item ${wi[1]}`;
  const run_ = url.match(/[?&]buildId=(\d+)/) ?? url.match(/\/actions\/runs\/(\d+)/);
  if (run_) return `run ${run_[1]}`;
  const issue = url.match(/github\.com\/[^/]+\/[^/]+\/issues\/(\d+)/);
  if (issue) return `issue #${issue[1]}`;
  try { return new URL(url).host.replace(/^www\./, ""); } catch { return "link"; }
};

const ago = (iso) => {
  const s = Math.max(0, (Date.now() - new Date(iso).getTime()) / 1000);
  if (s < 60) return "now";
  if (s < 3600) return `${Math.floor(s / 60)}m`;
  if (s < 86400) return `${Math.floor(s / 3600)}h`;
  return `${Math.floor(s / 86400)}d`;
};

export default class Inbox extends View {
  init(_props, cx) {
    this.dir = `${home()}/.herdr/inbox`;
    this.messages = [];
    this.error = null;
    this.marking = new Set();
    this.showRead = false;
    this.hovered = null;
    cx.spawn(async (cx) => {
      await exec("mkdir", ["-p", this.dir]);
      for (;;) {
        await this.load();
        cx.notify();
        try { await watchFolder(this.dir); } catch { return; }
      }
    });
    // Only the "5m ago" labels change with time.
    cx.timer.every(60000, (cx) => cx.notify());
    // A working agent runs: advance its frame only while one is shown working.
    this.frame = 0;
    cx.timer.every(100, (cx) => {
      const working = new Set(agents().filter((a) => a.status === "working").map((a) => a.address));
      if (!this.messages.some((m) => working.has(m.terminal))) return;
      this.frame++;
      cx.notify();
    });
  }

  async load() {
    try {
      const names = (await fs.readdir(this.dir)).filter((n) => n.endsWith(".json"));
      const read = await Promise.all(names.map(async (n) => {
        const path = `${this.dir}/${n}`;
        const text = await readTextFile(path).catch(() => null);
        if (text === null) return null; // removed since the listing
        try { return { ...JSON.parse(text), path }; } catch { return null; /* half-written: next watch */ }
      }));
      this.messages = read.filter(Boolean).sort((a, b) => (b.at ?? "").localeCompare(a.at ?? ""));
      this.error = null;
    } catch (e) {
      this.error = String(e?.message ?? e);
    }
  }

  // Read fresh and pass it as `expected`, so a session's newer write is never overwritten.
  markRead(m) {
    if (m.read || this.marking.has(m.path)) return;
    this.marking.add(m.path);
    m.read = true;
    (async () => {
      try {
        const text = await readTextFile(m.path);
        if (text === null) return;
        const cur = JSON.parse(text);
        if (cur.read || cur.at !== m.at) return;
        await writeTextFile(m.path, JSON.stringify({ ...cur, read: true }, null, 2), text);
      } catch { /* a newer message took its place: it stays unread */ }
      finally { this.marking.delete(m.path); }
    })();
  }

  dismiss(m) {
    this.messages = this.messages.filter((x) => x.path !== m.path);
    exec("rm", ["-f", m.path]);
  }

  clearRead() {
    const read = this.messages.filter((m) => m.read);
    this.messages = this.messages.filter((m) => !m.read);
    if (read.length) exec("rm", ["-f", ...read.map((m) => m.path)]);
  }

  // A click goes to the message's session: its own terminal while it runs, else a live
  // agent in the feature's or project's space, else that space. Links and reports have chips.
  open(m, live) {
    this.markRead(m);
    if (live) return run("pane.focus", { terminal: m.terminal });
    const names = [m.feature, m.project].filter(Boolean);
    for (const name of names) {
      const agent = agents().find((a) => a.space_name === name && a.pane);
      if (agent) return run("pane.focus", { pane: agent.pane });
    }
    for (const name of names) {
      const space = spaces().find((sp) => sp.name === name);
      if (space) return run("space.select", { id: space.id });
    }
    if (m.cwd) {
      const space = spaces().find((sp) => sp.folder && (m.cwd === sp.folder || m.cwd.startsWith(`${sp.folder}/`)));
      if (space) return run("space.select", { id: space.id });
    }
  }

  row(m, t, ctx) {
    const k = kindOf(m);
    const agent = ctx.agents.get(m.terminal);
    // Working again: the question was answered, so it no longer calls for attention.
    const color = agent?.status === "working" ? t.dim : t[k.color] ?? t.muted;
    const live = Boolean(m.terminal && ctx.live.has(m.terminal));
    const tabName = agent?.tab_name && !/^\d+$/.test(agent.tab_name) ? agent.tab_name : null;
    const who = tabName || m.feature || agent?.space_name || m.project || "session";
    const chips = [
      ...(m.links ?? []).map((url, i) => ({ key: `l${i}`, label: linkLabel(url), go: () => exec("open", [url]) })),
      ...(m.report ? [{ key: "r", label: "report", go: () => exec("open", [m.report]) }] : []),
    ];
    const chip = (x) => div().id(`c-${m.id}-${x.key}`).flex_none().px(6).py(1).rounded(4).text_size(11)
      .text_color(t.muted).bg(t.surface).border(1).border_color(t.border).cursor_pointer()
      .hover((s) => s.text_color(t.foreground).bg(t.hover))
      .on_click((_e, cx) => { cx.stop_propagation(); this.markRead(m); x.go(); cx.notify(); })
      .child(x.label);

    const hovered = this.hovered === m.id;
    return v_flex().id(`m-${m.id}`).w_full().px(8).py(7).gap(2).rounded(6)
      .bg(m.read ? "#00000000" : t.raised).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_hover((on, cx) => { if (on) this.hovered = m.id; else if (this.hovered === m.id) this.hovered = null; cx.notify(); })
      .on_click((_e, cx) => { this.open(m, live); cx.notify(); })
      .child(h_flex().gap(7).items_center()
        .child(svg(`${ICONS}/${kindOf(m).icon}.svg`).size(14).flex_none().text_color(color))
        .child(div().flex_1().min_w(0).truncate().text_color(m.read ? t.muted : t.foreground).when(!m.read, (el) => el.font_semibold()).child(who))
        .when(agent?.status === "working", (el) => el.child(/claude/i.test(agent.program?.name ?? agent.app ?? "")
          ? running(critterOf(agent.space), this.frame % 8)
          : svg("mods/workspace-chrome/spinner.svg").size(11).flex_none().text_color(t.working).spin(900)))
        .when(!hovered, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(ago(m.at))))
        .when(hovered, (el) => el.child(div().id(`x-${m.id}`).flex_none().px(3).rounded(4).text_size(13).text_color(t.dim).cursor_pointer()
          .hover((s) => s.text_color(t.foreground).bg(t.raised))
          .on_click((_e, cx) => { cx.stop_propagation(); this.dismiss(m); cx.notify(); })
          .child("×"))))
      .child(div().pl(21).text_size(12).truncate().text_color(m.read ? t.dim : t.muted).child(firstSentence(m.text)))
      .when(Boolean(m.detail), (el) => el.child(div().pl(21).text_size(11.5).truncate().text_color(t.dim).child(firstSentence(m.detail))))
      .when(chips.length > 0, (el) => el.child(h_flex().pl(21).pt(2).gap(4).flex_wrap().children(chips.map(chip))));
  }

  heading(label, count, t, color) {
    return h_flex().px(8).pt(6).gap(6).items_center().text_size(11).font_semibold()
      .child(div().text_color(color ?? t.muted).child(label))
      .child(div().text_color(t.dim).child(String(count)));
  }

  // The sidebar folded to icons: one button with the unread count, to the oldest unread question.
  compact(t, unread, needs, ctx) {
    const first = needs.find((m) => !m.read) ?? needs[0];
    return v_flex().id("inbox").size_full().items_center().pt(8)
      .on_size_change((size, cx) => { this.size = size; cx.notify(); })
      .child(div().id("inbox-compact").p(6).rounded(6).cursor_pointer().hover((s) => s.bg(t.hover))
        .on_click((_e, cx) => { if (first) this.open(first, ctx.live.has(first.terminal)); cx.notify(); })
        .child(svg(`${ICONS}/inbox.svg`).size(16).text_color(unread ? t.foreground : t.dim)))
      .when(unread > 0, (el) => el.child(div().px(5).rounded(8).bg(t.blocked).text_size(10).font_bold().text_color(t.background).child(String(unread))));
  }

  render(cx) {
    const t = theme();
    const ctx = {
      agents: new Map(agents().map((a) => [a.address, a])),
      live: new Set(terminals().filter((x) => x.state === "live").map((x) => x.address)),
    };
    // What you are looking at is read.
    const here = focused()?.terminal;
    for (const m of this.messages) if (!m.read && here && m.terminal === here) this.markRead(m);

    // A session that is working again has its answer: its messages wait under Running.
    const working = (m) => ctx.agents.get(m.terminal)?.status === "working";
    for (const m of this.messages) if (!m.read && working(m)) this.markRead(m);
    const running = this.messages.filter(working);
    const needs = this.messages.filter((m) => kindOf(m).needs && !working(m));
    const updates = this.messages.filter((m) => !kindOf(m).needs && !working(m));
    const unread = this.messages.filter((m) => !m.read).length;
    if ((this.size?.width ?? 999) < 120) return this.compact(t, unread, needs, ctx);

    const shownUpdates = this.showRead ? updates : updates.filter((m) => !m.read);
    const hiddenRead = updates.length - shownUpdates.length;
    const sortNeeds = [...needs].sort((a, b) => Number(a.read) - Number(b.read) || (b.at ?? "").localeCompare(a.at ?? ""));

    return v_flex().id("inbox").size_full().gap(2).text_size(12.8)
      .on_size_change((size, cx) => { this.size = size; cx.notify(); })
      .child(h_flex().px(14).pt(10).pb(4).gap(8).items_center()
        .child(div().flex_1().font_semibold().text_size(12).text_color(t.muted).child("Inbox"))
        .when(unread > 0, (el) => el.child(div().px(6).rounded(8).bg(t.blocked + "26").text_size(10.5).font_semibold().text_color(t.blocked).child(`${unread} new`)))
        .when(this.messages.some((m) => m.read), (el) => el.child(div().id("clear-read").text_size(11).text_color(t.dim).cursor_pointer()
          .hover((s) => s.text_color(t.foreground))
          .on_click((_e, cx) => { this.clearRead(); cx.notify(); })
          .child("Clear read"))))
      .child(v_flex().id("inbox-list").flex_1().min_h(0).px(6).pb(8).gap(2).overflow_y_scrollbar()
        .when(Boolean(this.error), (el) => el.child(div().px(8).text_size(11.5).text_color(t.blocked).child(`Inbox unreadable: ${this.error}`)))
        .when(this.messages.length === 0, (el) => el.child(div().px(8).pt(4).text_size(12).text_color(t.dim)
          .child("Nothing yet. Sessions post here with `inbox post`, and each Claude turn's headline lands here.")))
        .when(needs.length > 0, (el) => el.child(this.heading("Needs you", needs.filter((m) => !m.read).length || needs.length, t, t.blocked))
          .children(sortNeeds.map((m) => this.row(m, t, ctx))))
        .when(running.length > 0, (el) => el.child(this.heading("Running", running.length, t, t.working))
          .children(running.map((m) => this.row(m, t, ctx))))
        .when(shownUpdates.length > 0, (el) => el.child(this.heading("Updates", shownUpdates.length, t))
          .children(shownUpdates.slice(0, UPDATES_SHOWN).map((m) => this.row(m, t, ctx))))
        .when(updates.length > 0, (el) => el
          .when(hiddenRead > 0 || shownUpdates.length > UPDATES_SHOWN, (el) => el.child(div().id("show-read").px(8).pt(2).text_size(11).text_color(t.dim).cursor_pointer()
            .hover((s) => s.text_color(t.muted))
            .on_click((_e, cx) => { this.showRead = !this.showRead; cx.notify(); })
            .child(this.showRead ? "Hide read updates" : `${hiddenRead} read update${hiddenRead === 1 ? "" : "s"}`)))));
  }
}
