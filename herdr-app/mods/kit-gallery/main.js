// The kit gallery: every component of the pixel kit (kit/ui.js) in every state, on one page, so a
// single screenshot shows how the whole camp looks. Open it from the palette: "Camp: kit gallery".
import { View, div } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { theme, notify, props, shared, setShared } from "herdr";
import { title, state, rule, verb, count, object, prop, icon, pointer, check, meter, ground, meadow, trail, box, button, quiet, earnStar, Beat } from "./kit/ui.js";

const STATES = [["WORKING", "working"], ["NEEDS YOU", "blocked"], ["DONE", "done"], ["NEW", "done"], ["CHANGED", "working"], ["REMOVED", "blocked"]];

export default class Gallery extends View {
  init(_props, cx) {
    this.beat = new Beat(cx);
    // Opened with { toast: "success" } it posts a sample toast, to see the camp's toast mod.
    if (props()?.toast) this.toast(props().toast);
    // Opened with { star: true } it earns a star, to see the status bar count it.
    if (props()?.star) earnStar(shared, setShared);
  }

  toast(level) {
    const text = { success: ["TimeHub finished", "The holiday codes are in."], error: ["Build failed", "Two tests in the inbox mod fail."],
      warning: ["Usage at 80%", "The 5h window resets in 1h12m."], info: ["New version", "Herdr restarts when you are idle."] }[level];
    notify({ title: text[0], body: text[1], level });
  }

  render() {
    const t = theme();
    const ground0 = t.background, f = this.beat.frame;
    const section = (name, ...kids) => v_flex().gap(10).child(title(name, { color: t.foreground })).child(h_flex().flex_wrap().gap(14).items_center().children(kids));
    return v_flex().id("gallery").size_full().relative().overflow_y_scrollbar().bg(ground0)
      .child(ground(1, { ground: ground0 }))
      .child(v_flex().relative().p(28).gap(26)
        .child(rule("HERDR", "YOU", { noun: t.foreground, tone: t.accent, ground: ground0, beat: f }))
        .child(section("STATES",
          ...STATES.map(([w, c]) => state(w, { tone: t[c], beat: f })),
          state("IDLE", { tone: quiet(t.muted, ground0, 0.4) }),
          state("DONE", { tone: t.done, px: 1 }), count(42, { color: t.muted })))
        .child(section("RULES",
          rule("INBOX", "EMPTY", { noun: t.foreground, tone: t.done, ground: ground0 }),
          rule("AGENTS", "WORKING", { noun: t.foreground, tone: t.working, ground: ground0, beat: f }),
          rule("HERDR", "YOU", { noun: t.foreground, tone: t.accent, ground: ground0, and: { word: "WIN", tone: t.done } }),
          // A name in plain text with a joining word: the pane header and the inbox cards.
          h_flex().gap(6).items_center().child(div().text_color(t.foreground).child("Claude Code"))
            .child(verb("IS", { color: t.foreground, ground: ground0 })).child(state("NEEDS YOU", { tone: t.blocked, beat: f })),
          h_flex().gap(6).items_center().child(div().text_color(t.foreground).child("TimeHub"))
            .child(verb("HAS", { color: t.foreground, ground: ground0 })).child(state("QUESTION", { tone: t.blocked, beat: f }))))
        .child(section("OBJECTS",
          ...["house", "tower", "chest", "barrel", "crate", "cart", "boat", "portal", "cloud"].map((o, i) =>
            object(o, { color: [t.working, t.working, t.ansi11, t.ansi11, t.ansi11, t.ansi13, t.ansi13, t.done, t.done][i], beat: f, px: 3 })),
          ...["sprout", "tuft", "flower", "mushroom", "pebble"].map((p) => prop(p, { color: quiet(t.done, ground0, 0.4), px: 3 })),
          ...["heart", "star", "flag"].map((n) => icon(n, { color: t.accent, beat: f, px: 3 }))))
        .child(section("CONTROLS",
          pointer({ color: t.accent, beat: f }), check(false, { color: t.muted }), check(true, { color: t.muted, tone: t.done }),
          meter(0.34, { tone: t.done, empty: quiet(t.muted, ground0, 0.6) }), meter(0.9, { tone: t.blocked, empty: quiet(t.muted, ground0, 0.6) }),
          button("go", "Go", { tone: t.accent, text: ground0, ground: ground0 }),
          button("no", "No", { tone: t.raised, text: t.foreground, ground: ground0 }),
          button("earn-star", "Earn a star", { tone: t.raised, text: t.foreground, ground: ground0, onClick: () => earnStar(shared, setShared) }),
          ...["success", "warning", "error", "info"].map((l) => button(`toast-${l}`, `Toast: ${l}`, { tone: t.raised, text: t.foreground, ground: ground0, onClick: () => this.toast(l) }))))
        .child(section("BOXES",
          div().w(420).child(box("card", { fill: t.popover ?? t.raised, frame: t.raised, ground: ground0,
            inner: (el) => el.child(v_flex().gap(6)
              .child(h_flex().gap(5).items_center().child(div().text_color(t.foreground).font_semibold().child("TimeHub"))
                .child(verb("HAS", { color: t.foreground, ground: t.raised, px: 1 })).child(state("QUESTION", { tone: t.blocked, beat: f, px: 1 })))
              .child(div().text_color(t.foreground).child("Shall I add ZF21 to the holiday codes?"))
              .child(h_flex().gap(8).child(button("y", "Go", { tone: t.accent, text: ground0, ground: t.popover ?? t.raised })).child(button("n", "No", { tone: t.raised, text: t.foreground, ground: t.popover ?? t.raised })))) })),
          v_flex().w(300).gap(10).child(trail({ ground: ground0 })).child(div().h(60).w(300).relative().overflow_hidden()
            .child(meadow({ ground: ground0 }))))));
  }
}
