// Inbox: every Herdr session's updates in one list, always in the sidebar.
// Sessions write one JSON file per message to ~/.herdr/inbox/ (`inbox post`, and the
// Claude Code Stop hook `inbox hook-stop`, which keeps one message per session).
// A click on a message goes to its session's terminal; a chip opens its link or report.
// A card that needs you, from a session waiting for its answer, has Go and No buttons that
// type `go` or `no` into that session (`hc send`, which waits if you are mid-draft there).
// When the reply offered options, they are listed to tick: Go then sends `2b go` for each.

import { View, div, svg, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import * as fs from "fs/promises";
import { agents, spaces, terminals, focused, run, exec, hc, theme, home, readTextFile, writeTextFile, watchFolder } from "herdr";

const ICONS = "mods/inbox";
const KINDS = {
  question: { icon: "question", label: "Question", color: "blocked", needs: true },
  review: { icon: "review", label: "Review", color: "accent", needs: true },
  blocked: { icon: "blocked", label: "Blocked", color: "blocked", needs: true },
  done: { icon: "done", label: "Done", color: "done", needs: false },
  update: { icon: "update", label: "Update", color: "muted", needs: false },
};
const kindOf = (m) => KINDS[m.kind] ?? KINDS.update;
// What a button sends, in words: "Go", or "Go with 2a, 2c" when options are ticked.
const answerLabel = (word, picks) => {
  const w = word[0].toUpperCase() + word.slice(1);
  return picks.length ? `${w} ${word === "no" ? "to" : "with"} ${picks.join(", ")}` : w;
};
// Only the first sentence: "Merged. CI is green and…" shows as "Merged". A full stop inside
// a word or number (v0.1.113, PR.md) doesn't end it; clicking the card shows the rest.
const firstSentence = (text) => (text ?? "").split(/(?<=[.!?;:])\s+/)[0].replace(/[.;:]$/, "");
const UPDATES_SHOWN = 25;
// The empty inbox: a small fantasy scene, a different one each time it empties.
// Made by critters/emblem.py (30 x 20 pixels, 4 frames each), which also sets these two.
const EMBLEM = "sprite/emblem/379389f8"; // set by critters/emblem.py
const SCENES = [["keep", "All quiet in the keep"], ["camp", "The camp sleeps by the fire"], ["owl", "The owl keeps watch"]]; // set by critters/emblem.py: [name, caption]
const EMBLEM_W = 30, EMBLEM_H = 20, EMBLEM_FRAMES = 4;
const ANSWERS = ["go", "no"]; // for an offer; a card with `answers` (yes/no for a plain question) says its own
const WAITING = new Set(["done", "idle"]); // its turn is over: not working, no dialog open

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

// Types the answer straight into a session whose prompt is empty, as if from the keyboard.
// `hc send` waits for ~3 s of quiet screen first, and Claude's animated status line keeps
// it from ever going quiet, so that took a while. False when the prompt holds a draft, can't
// be found, or the terminal has no pane to type into: then the caller uses hc send.
async function typeNow(terminal, text) {
  const r = await hc(["read", terminal]).catch(() => null);
  if (!r || r.code !== 0) return false;
  const lines = r.stdout.split("\n");
  let at = -1;
  lines.forEach((l, i) => { if (l.startsWith("❯")) at = i; });
  if (at < 0 || lines[at].slice(1).trim()) return false;
  for (const l of lines.slice(at + 1)) {
    if (/^─{3,}/.test(l)) break;
    if (l.trim()) return false; // a draft over several lines
  }
  try {
    for (const ch of text) run("terminal.send_key", { terminal, keys: ch === " " ? "space" : ch });
    run("terminal.send_key", { terminal, keys: "enter" });
    return true;
  } catch {
    return false;
  }
}

const turn = (m) => `${m.id}@${m.at}`;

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
    // Keyed by turn(m): a session's card keeps its id from turn to turn, and an answer
    // belongs to one question only.
    this.answers = new Map(); // turn -> "sending go", "sent go", or an error
    this.picks = new Map(); // turn -> ticked option codes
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
    // The empty inbox's scene and its frames, only while the inbox is empty.
    this.frame = 0;
    this.scene = Math.floor(Math.random() * SCENES.length);
    cx.timer.every(600, (cx) => { if (this.quiet) { this.frame = (this.frame + 1) % EMBLEM_FRAMES; cx.notify(); } });
    // Redraw when a session starts or stops working, for its spinner.
    this.working = "";
    cx.timer.every(1000, (cx) => {
      const working = agents().filter((a) => a.status === "working").map((a) => a.address).sort().join();
      if (working === this.working) return;
      this.working = working;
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

  // Types the answer into the card's session and presses enter.
  answer(m, word, cx) {
    const key = turn(m);
    const picks = [...(this.picks.get(key) ?? [])].sort();
    this.picks.delete(key);
    word = picks.length ? picks.map((code) => `${code} ${word}`).join(" ") : word;
    this.answers.set(key, `sending ${word}`);
    this.markRead(m);
    cx.spawn(async (cx) => {
      if (await typeNow(m.terminal, word)) {
        this.answers.set(key, `sent ${word}`);
        return cx.notify();
      }
      // Up to two minutes: hc holds the send while you have a half-typed draft in that terminal.
      const r = await exec("hc", ["send", m.terminal, word], { timeout: 120000 }).catch((e) => ({ code: 1, stderr: String(e?.message ?? e) }));
      this.answers.set(key, r.code === 0 ? `sent ${word}` : `not sent: ${(r.stderr || r.stdout || "hc failed").trim().split("\n")[0]}`);
      cx.notify();
    });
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
    const answer = this.answers.get(turn(m));
    const askable = ctx.askable.has(m.id);
    const picked = [...(this.picks.get(turn(m)) ?? [])].sort();
    return v_flex().id(`m-${m.id}`).w_full().px(8).py(7).gap(2).rounded(6)
      .bg(m.read ? "#00000000" : t.raised).cursor_pointer()
      .hover((s) => s.bg(t.hover))
      .on_hover((on, cx) => { if (on) this.hovered = m.id; else if (this.hovered === m.id) this.hovered = null; cx.notify(); })
      .on_click((_e, cx) => { this.open(m, live); cx.notify(); })
      .child(h_flex().gap(7).items_center()
        .child(svg(`${ICONS}/${k.icon}.svg`).size(14).flex_none().text_color(color))
        .child(div().flex_1().min_w(0).truncate().text_color(m.read ? t.muted : t.foreground).when(!m.read, (el) => el.font_semibold()).child(who))
        .when(agent?.status === "working", (el) => el.child(
          svg("mods/workspace-chrome/spinner.svg").size(11).flex_none().text_color(t.working).spin(900)))
        .when(!hovered, (el) => el.child(div().flex_none().text_size(11).text_color(t.dim).child(ago(m.at))))
        .when(hovered, (el) => el.child(div().id(`x-${m.id}`).flex_none().px(3).rounded(4).text_size(13).text_color(t.dim).cursor_pointer()
          .hover((s) => s.text_color(t.foreground).bg(t.raised))
          .on_click((_e, cx) => { cx.stop_propagation(); this.dismiss(m); cx.notify(); })
          .child("×"))))
      .child(div().pl(21).text_size(12).truncate().text_color(m.read ? t.dim : t.muted).child(firstSentence(m.text)))
      // On a card you can answer, the question is spelled out in full: it is what Go and No answer.
      .when(Boolean(m.detail) && !askable, (el) => el.child(div().pl(21).text_size(11.5).truncate().text_color(t.dim).child(firstSentence(m.detail))))
      .when(Boolean(m.detail) && askable, (el) => el.child(div().pl(21).pt(3).text_size(12.5).text_color(t.foreground).child(m.detail)))
      .when(chips.length > 0, (el) => el.child(h_flex().pl(21).pt(2).gap(4).flex_wrap().children(chips.map(chip))))
      .when(askable && (m.options?.length ?? 0) > 1, (el) => el.child(this.optionList(m, t)))
      .when(askable, (el) => el.child(h_flex().pl(21).pt(4).gap(6).children((m.answers ?? ANSWERS).map((w, i) =>
        this.button(`a-${m.id}-${w}`, answerLabel(w, picked), i === 0, t, (cx) => this.answer(m, w, cx))))))
      .when(Boolean(answer), (el) => el.child(div().pl(21).pt(2).text_size(11).truncate()
        .text_color(answer?.startsWith("not sent") ? t.blocked : t.dim).child(answer)));
  }

  // The options a reply offered, each a line to tick; the recommended one says so.
  optionList(m, t) {
    const picks = this.picks.get(turn(m)) ?? new Set();
    return v_flex().pl(21).pt(4).gap(3).children(m.options.map((o) => {
      const on = picks.has(o.code);
      return h_flex().id(`o-${m.id}-${o.code}`).gap(6).items_center().cursor_pointer()
        .on_click((_e, cx) => {
          cx.stop_propagation();
          const set = new Set(picks);
          if (on) set.delete(o.code); else set.add(o.code);
          this.picks.set(turn(m), set);
          cx.notify();
        })
        .child(div().size(12).flex_none().rounded(3).flex().items_center().justify_center()
          .when(on, (el) => el.bg(t.accent).child(svg("mods/workspace-chrome/check.svg").size(10).text_color(t.background)))
          .when(!on, (el) => el.border(1.5).border_color(t.dim)))
        .child(div().flex_none().text_size(11.5).text_color(t.dim).child(o.code))
        .child(div().flex_1().min_w(0).truncate().text_size(12).text_color(on ? t.foreground : t.muted).child(o.label))
        .when(Boolean(o.recommended), (el) => el.child(div().flex_none().text_size(10.5).text_color(t.dim).child("recommended")));
    }));
  }

  button(id, label, primary, t, go) {
    return div().id(id).flex_none().px(10).py(2).rounded(4).text_size(11.5).font_semibold().cursor_pointer()
      .when(primary, (el) => el.bg(t.accent).text_color(t.background).hover((s) => s.opacity(0.85)))
      .when(!primary, (el) => el.border(1).border_color(t.border).text_color(t.foreground).hover((s) => s.bg(t.hover)))
      .on_click((_e, cx) => { cx.stop_propagation(); go(cx); cx.notify(); })
      .child(label);
  }

  // Nothing needs you and nothing runs: a scene, with every frame mounted and one shown,
  // so nothing flashes empty while a frame loads.
  emblem(t) {
    const w = EMBLEM_W * 3, h = EMBLEM_H * 3;
    const [name, caption] = SCENES[this.scene];
    return v_flex().w_full().items_center().pt(28).pb(12).gap(10)
      .child(div().relative().w(w).h(h).flex_none().children(Array.from({ length: EMBLEM_FRAMES }, (_, k) =>
        image(`${EMBLEM}/${name}-${k}.png`).absolute().top(0).left(0).w(w).h(h).opacity(k === this.frame ? 1 : 0))))
      .child(div().text_size(12.5).text_color(t.muted).child(caption))
      .child(div().px(16).text_size(11.5).text_color(t.dim).text_center().child("Sessions report here when they need you or finish."));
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
    this.quiet = false; // set below; the folded sidebar shows no scene, so it needs no frames
    if ((this.size?.width ?? 999) < 120) return this.compact(t, unread, needs, ctx);

    const shownUpdates = this.showRead ? updates : updates.filter((m) => !m.read);
    const quiet = needs.length === 0 && running.length === 0 && shownUpdates.length === 0;
    if (quiet && this.wasBusy) this.scene = (this.scene + 1) % SCENES.length;
    this.wasBusy = !quiet;
    this.quiet = quiet;
    const hiddenRead = updates.length - shownUpdates.length;
    // Cards that can be answered now: from a live session whose turn is over, and only its
    // newest card, since Go answers what the session said last.
    const newest = new Map();
    for (const m of this.messages) if (m.terminal && (newest.get(m.terminal)?.at ?? "") < (m.at ?? "")) newest.set(m.terminal, m);
    ctx.askable = new Set(needs.filter((m) => m.terminal && ctx.live.has(m.terminal) && !this.answers.has(turn(m))
      && newest.get(m.terminal) === m
      && WAITING.has(ctx.agents.get(m.terminal)?.status)).map((m) => m.id));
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
        .when(this.quiet, (el) => el.child(this.emblem(t)))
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
