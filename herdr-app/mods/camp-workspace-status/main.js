import { View, div, svg } from "gpui-kit";
import { h_flex } from "gpui-base";
import { spaces, agents, theme, run, window, keys, exec, home, readTextFile, watchFolder, shared } from "herdr";
import { title, state, count, icon, meter as cells, quiet, stars, Beat } from "./kit/ui.js";

function formatShortcut(keys, mac) {
  const labels = mac
    ? { control: "⌃", alt: "⌥", shift: "⇧", platform: "⌘", function: "Fn" }
    : { control: "Ctrl", alt: "Alt", shift: "⇧", platform: "Super", function: "Fn" };
  const modifier = new Map([
    ["ctrl", "control"], ["alt", "alt"], ["shift", "shift"], ["fn", "function"],
    ["cmd", "platform"], ["super", "platform"], ["win", "platform"],
    ["secondary", mac ? "platform" : "control"],
  ]);
  const keyLabels = new Map([...Object.entries(labels), ["escape", "Esc"], ["pageup", "Page Up"], ["pagedown", "Page Down"]]);
  const lowerAscii = text => text.replace(/[A-Z]/g, letter => letter.toLowerCase());

  return (keys ?? "").split(/\p{White_Space}+/u).filter(Boolean).map(stroke => {
    const parts = stroke.split("-");
    const held = new Set();
    let key;
    for (let i = 0; i < parts.length; i++) {
      const part = parts[i];
      const lower = lowerAscii(part);
      const mod = modifier.get(lower);
      if (mod) {
        held.add(mod);
      } else if (i === parts.length - 1) {
        if (/^[A-Z]$/.test(part)) held.add("shift");
        key = lower;
      } else if (parts[i + 1] === "" && stroke.endsWith("-")) {
        key = "-";
        break;
      } else if (parts[i + 1].length > 1 && parts[i + 1].startsWith(">")) {
        key = part;
        i++;
      } else {
        return stroke;
      }
    }
    // A modifier-only stroke presses the first held key in GPUI's priority order.
    if (key === undefined) {
      key = ["shift", "control", "alt", "platform", "function"].find(mod => held.has(mod));
      if (key === undefined) return stroke;
      held.delete(key);
    }
    const first = [...key][0] ?? "";
    const label = keyLabels.get(key) ?? first.toUpperCase() + key.slice(first.length);
    return [...Object.keys(labels).filter(mod => held.has(mod)).map(mod => labels[mod]), label].join(mac ? "" : " ");
  }).join(", ");
}

// "2h10m", "3d4h": time left until a reset at epoch seconds.
function until(at) {
  const s = Math.max(0, Math.floor(at - Date.now() / 1000));
  const d = Math.floor(s / 86400), h = Math.floor((s % 86400) / 3600), m = Math.floor((s % 3600) / 60);
  return d > 0 ? `${d}d${h}h` : h > 0 ? `${h}h${m}m` : `${m}m`;
}

export default class WorkspaceStatus extends View {
  // The plan's usage, kept by the Claude Code status line (claude/usage.sh).
  init(_props, cx) {
    this.dir = `${home()}/.herdr/usage`;
    this.usage = null;
    cx.spawn(async (cx) => {
      await exec("mkdir", ["-p", this.dir]);
      for (;;) {
        const text = await readTextFile(`${this.dir}/usage.json`).catch(() => null);
        try { this.usage = text ? JSON.parse(text) : null; } catch { /* half-written: next watch */ }
        cx.notify();
        try { await watchFolder(this.dir); } catch { return; }
      }
    });
    // The reset countdowns, and a window that passed its reset.
    cx.timer.every(60000, (cx) => cx.notify());
    // A star just earned twinkles for a few seconds.
    this.beat = new Beat(cx, () => Date.now() - stars(shared).at < 6000);
  }

  // One limit: its label, an 8-cell pixel meter, the percentage, and when it resets.
  meter(t, name, used, resets) {
    if (typeof used !== "number") return null;
    const passed = typeof resets === "number" && resets * 1000 <= Date.now();
    const pct = passed ? 0 : Math.round(used);
    const color = pct < 50 ? t.done : pct < 80 ? t.working : t.blocked;
    // The kit's meter: eight flat cells, the used ones in the limit's colour.
    return h_flex().gap(6).items_center()
      .child(title(name.toUpperCase(), { color: t.muted, px: 1 }))
      .child(cells(pct / 100, { tone: color, empty: quiet(t.muted, t.chrome, 0.6), px: 1.5 }))
      .child(div().text_color(color).child(`${pct}%`))
      .when(typeof resets === "number" && !passed, el => el.child(div().text_color(t.dim).child(until(resets))));
  }

  // The palette key as actually bound, not a hardcoded one; without a
  // binding the hint stays useful ("commands") instead of lying.
  hint(t) {
    const b = keys().find((k) => k.section === "global" && k.action === "app.palette");
    const key = formatShortcut(b?.keys, window()?.platform === "macos");
    return key ? `${key}  commands` : "commands";
  }

  render() {
    const t = theme();
    const space = spaces().find(s => s.active);
    const list = agents();
    const needs = list.filter(a => a.status === "blocked").length;
    const label = (icon, text) => h_flex().gap(6).items_center().child(svg(`sprite/px/${icon}.svg`).size(12)).child(text);
    return h_flex().size_full().px(14).gap(16).items_center().bg(t.chrome).border_t(1).border_color(t.border).text_size(11.8).text_color(t.muted)
      .child(label(space?.machine ? "server" : "monitor", space?.machine ?? "This computer"))
      .when(Boolean(space?.branch), el => el.child(label("branch", space.branch)))
      // AGENTS 9, and when someone waits, NEEDS YOU as a block with its count.
      .child(h_flex().gap(6).items_center().child(title("AGENTS", { color: t.muted, px: 1 })).child(count(list.length, { color: t.dim }))
        .when(needs > 0, el => el.child(state("NEEDS YOU", { tone: t.blocked, px: 1 })).child(count(needs, { color: t.blocked }))))
      // Today's stars: one for every turn an agent finished.
      .when(stars(shared).n > 0, el => el.child(h_flex().gap(5).items_center()
        .child(icon("star", { color: t.accent, beat: this.beat.frame, px: 1.5 })).child(count(stars(shared).n, { color: t.accent }))))
      .child(div().flex_1())
      .when(Boolean(this.usage), el => {
        const u = this.usage;
        const items = [this.meter(t, "5h", u.session, u.session_resets), this.meter(t, "week", u.week, u.week_resets)].filter(Boolean);
        return el.children(items);
      })
      .child(div().id("palette").text_color(t.dim).on_click(() => run("app.palette")).child(this.hint(t)));
  }
}
