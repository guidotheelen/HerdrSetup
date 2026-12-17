// The words the kit draws, as blocks (state) and bare letters (title). critters/kit.mjs draws
// them into sprite/kit/; state() and title() show any other word as plain text, so a new label
// never vanishes.
// Add a word here and run `node critters/kit.mjs` to give it a plate.
export const WORDS = [
  // sidebar titles
  "SPACES", "AGENTS", "INBOX",
  // agent states, as the agents list groups them
  "NEEDS YOU", "WORKING", "DONE", "IDLE", "PINNED",
  // inbox card kinds
  "QUESTION", "REVIEW", "BLOCKED", "UPDATE", "UPDATES",
  // change states, as the Files and Changes panels show them
  "NEW", "CHANGED", "REMOVED",
  // rules and the game's own words
  "IS", "HAS", "AND", "YOU", "WIN", "HERDR", "EMPTY",
  // panels, menus, toasts and the status bar
  "FILES", "CHANGES", "MENU", "INFO", "ERROR", "WARNING", "WEEK", "5H", "STATES", "RULES", "OBJECTS", "CONTROLS", "BOXES",
];
