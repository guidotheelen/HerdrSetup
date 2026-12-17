// Sizes of the kit's big still sprites, in kit pixels, shared by critters/kit.mjs (which draws
// them) and kit/ui.js (which lays them out at PX points a pixel).
// The ground is tiled (kit/ui.js ground): one small texture repeated is far lighter than one huge one.
export const GROUND = { w: 300, h: 700, seeds: ["camp", "keep", "owl"] };
export const MEADOW = { w: 300, h: 10, tones: ["leaf", "petal", "cap", "stone"] };
export const PATH = { length: 700, thick: 2 };
// The jagged frame lines: long enough for a wide window at 2 pt a pixel, clipped to their side.
export const EDGE = { length: 1000, thick: 2 };
