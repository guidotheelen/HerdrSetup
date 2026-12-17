// The camp's notifications, cloned from Herdr's toast (Apache 2.0, see NOTICE) and drawn with the
// pixel kit: a game dialog box with the level as a state block (INFO, DONE, WARNING, ERROR) and
// the program's icon beside it. Anything can post one with notify({ title, body, level, icon,
// action }); click to run its action and dismiss it. Chosen by the layout root's "toast".
import { View, div, image } from "gpui-kit";
import { v_flex, h_flex } from "gpui-base";
import { props, closeOverlay, run, theme } from "herdr";
import { state, icon, button, shade, framed } from "./kit/ui.js";

const LEVEL = { error: ["ERROR", "blocked"], warning: ["WARNING", "working"], success: ["DONE", "done"], info: ["INFO", "accent"] };

export default class Toast extends View {
  render() {
    const t = theme();
    const p = props() ?? {};
    const login = /^([a-z0-9][a-z0-9_.-]{0,31}) needs login; run hc machine login \1$/.exec(p.body ?? "");
    const command = login ? `hc machine login ${login[1]}` : null;
    const [word, role] = LEVEL[p.level] ?? LEVEL.info;
    const tone = t[role] ?? t.accent;
    const text = (value) => p.fitHeight
      ? div().child(value)
      : div().truncate().child(typeof value === "string" ? value.split("\n", 1)[0] : value);
    // The frame is the level's colour, heavier along the bottom, like the inbox's dialog boxes.
    return div().id("toast").relative()
      .when(p.fitHeight, (el) => el.w_full().flex_none())
      .when(!p.fitHeight, (el) => el.size_full())
      .when(true, (el) => framed(el, shade(tone)))
      .child(h_flex().size_full().when(p.fitHeight, (el) => el.min_h(64).py(10)).px(14).gap(10).items_center()
        .bg(t.popover).cursor_pointer().hover((s) => s.bg(t.hover))
        .on_click(() => {
          if (p.action?.name) run(p.action.name, p.action.args ?? {});
          closeOverlay(p.overlay);
        })
        .child(v_flex().gap(6).items_center().flex_none()
          .child(state(word, { tone, px: 1 }))
          // Something finished: a star, like the one the status bar just counted.
          .when(p.level === "success", (el) => el.child(icon("star", { color: t.accent, px: 1.5 })))
          .when(Boolean(p.icon), (el) => el.child(image(p.icon).w(18).h(18))))
        .child(v_flex().flex_1().overflow_hidden().gap(1)
          .child(text(login ? `${login[1]} needs a login: run` : p.title ?? "").font_semibold().text_size(13).text_color(t.foreground))
          .when(!login && Boolean(p.body), (el) => el.child(text(p.body).text_size(12).text_color(t.muted)))
          .when(Boolean(login), (el) => el.child(h_flex().gap(8).items_center()
            .child(div().flex_1().min_w(0).truncate().tooltip(command).text_size(12).text_color(t.muted).child(command))
            .child(button("toast-login-copy", this.copied ? "Copied" : "Copy", {
              tone: t.raised, text: t.foreground, ground: t.popover, size: 12, px: 8,
              onClick: (_e, cx) => { cx.stop_propagation(); cx.write_to_clipboard(command); this.copied = true; cx.notify(); },
            }))))));
  }
}
