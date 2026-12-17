// One side of the hand-drawn frame around the camp's terminals: a thin layout block (props
// { edge: "top" | "bottom" | "left" | "right" }) that draws a dashed line (kit edge()), in pixels of 1.5 pt
// (3 device pixels on Retina, so the dashes stay crisp). Herdr can
// only draw a pane's border as a plain line, so the camp layout sets it to 0 and puts four of these
// around the tab block. The line takes the accent while a terminal has the keyboard.
import { View } from "gpui-kit";
import { props, theme, focused } from "herdr";
import { edge } from "./kit/ui.js";

export default class Frame extends View {
  render() {
    const t = theme();
    return edge(props()?.edge ?? "top", { color: focused()?.terminal ? t.accent : t.border, px: 1.5 });
  }
}
