# Herdr setup

One Herdr space per feature, each with its own git worktree and Claude session.
Every session reports to one Inbox in Herdr's sidebar. There is no orchestrator session.

## What is here

| Path | Lives at | What it does |
|---|---|---|
| `bin/feature` | `~/.local/bin/feature` | `feature start <name> "<task>"` makes worktree `../<repo>-worktrees/<name>` on `feat/<name>` and opens a Herdr space with Claude in it. `feature ls`, `feature done <name>`. |
| `bin/lidwake` | `~/.local/bin/lidwake` | Turns sleep off with `pmset disablesleep` for the skull can, on a lease the mod renews every 45 s; a watchdog turns sleep back on 3 minutes after the last renewal. Run `lidwake setup` once: it adds a sudoers rule for just those two `pmset` commands. |
| `bin/inbox` | `~/.local/bin/inbox` | Messages as JSON files in `~/.herdr/inbox/`. `inbox post` opens a card (or updates the card with the same link), `inbox close` closes cards by id, link or session; also `ls`, `read`, `rm`, `prune`, and the Claude Code `hook-stop` and `hook-notify` hooks. `hook-stop` also closes the session's own question, blocked and link-less review cards once you have replied to it since. |
| `herdr-app/mods/inbox` | `~/.config/herdr-app/mods/inbox` | Sidebar mod that draws the inbox. A click jumps to the session's terminal, a chip opens its link. A card that needs you, from a session waiting for its answer, has Go and No buttons that type `go` or `no` into it with `hc send`, or Yes and No when its question asks about a fact rather than offering to do something. When the reply offered a choice, each option is a button of its own that sends `2b go`, the recommended one first, then No. |
| `herdr-app/mods/peon-agents` | `~/.config/herdr-app/mods/peon-agents` | Agents list, cloned from Herdr's `agents` mod. Each Claude agent is drawn as its space's critter, animated by state. Hover a row and click the can next to the critter to caffeinate that session: the Mac stays awake while it works. The skull can next to it goes further: you can close the lid and the Mac keeps going until that session is done, through `bin/lidwake`. |
| `herdr-app/mods/pixel-spaces` | `~/.config/herdr-app/mods/pixel-spaces` | Spaces list, cloned from Herdr's `spaces` mod. Each space gets a pixel icon on its color, the least used of 17 drawn by `critters/icons.py`; a name that starts with an emoji keeps it. |
| `herdr-app/mods/camp-*` | `~/.config/herdr-app/mods/camp-*` | Clones of Herdr's `workspace-chrome`, `tabs`, `pane`, `workspace-status`, `toast`, `menu`, `new-menu`, `files` and `changes` for the camp layout, drawn with the pixel kit: the brand as the rule HERDR IS YOU, agent states as blocks in the pane header, a flag on a tab that waits for you and a star on one that is done, usage as cell meters, and toasts as dialog boxes with their level as a block. It plays a little: every turn an agent finishes earns a star (counted for the day in the status bar, twinkling when new, kept in shared state by the kit's `stars()`/`earnStar()`), and once stars are earned and no agent is working or waiting, the brand turns into HERDR IS WIN with a flag (the layout root's `"toast"` picks `camp-toast`). The menus are dialog boxes with a title word and the kit's pointer (the root's `"terminal_menu"` picks `camp-menu`; `camp-tabs` and `pixel-spaces` open it for tabs and spaces), and the Files and Changes panels show git states as blocks (NEW, CHANGED, REMOVED, BLOCKED). `camp-frame` is the setup's own: Herdr draws a pane's border only as a straight line, so the camp layout sets it to 0 and wraps the terminals in four thin `camp-frame` blocks that draw a hand-drawn dashed line, like the board's paths, (the kit's `edge()`), in the accent while a terminal has the keyboard. Also: pixel icons from `sprite/px`, square corners, a still torch for working, and in the status bar the plan's usage from `claude/usage.sh`. Clones don't get Herdr's updates; the inbox layout keeps the shipped ones. |
| `herdr-app/mods/kit-gallery` | `~/.config/herdr-app/mods/kit-gallery` | Every component of the pixel kit in every state on one page, with buttons that post a sample toast of each level. Open it from the palette: `Camp: kit gallery`. |
| `herdr-app/kit` | copied into each mod's `kit/` | The pixel kit, inspired by the rules of puzzle games like *Baba Is You* (the rules only: the art, palette and lettering are this setup's own). Things are bare letters (titles), states are blocks with the letters cut out (Working, Needs you, the inbox kinds, change states), and an inactive state is its own colour dimmed, not grey. The letters are a 5-pixel skeleton drawn at double weight, with their free corners worn round so they look hand-drawn. Only what is alive breathes: a few outline pixels change per frame, every 260 ms. `pixel.js` is the pure core (alphabet, `heavyGlyph`, `wordBare`, `wordBlock`, `boil`, SVG output), which `critters/kit.mjs` uses too. `words.js` lists the words the kit draws (`state()` and `title()` show any other word as plain text; add one and run `node critters/kit.mjs`, which also writes `manifest.js`, each sprite's file name and size). `ui.js` has the components every mod builds from, so no mod draws pixels by hand: `title()` for things, `state()` for states, `rule()` for a sentence (INBOX IS EMPTY), `count()` in heavy digits, `object()`, `prop()`, `icon()`, `pointer()`, `check()`, `meter()` (flat cells), `ground()` (a level floor under a panel: a square dot grid), `meadow()` (props along the bottom), `trail()` (a hand-dashed divider), `box()` (a dialog frame), `button()`, `selected()` (the raised row with the pointer), `gitState()`, `framed()`, `notch()` and `quiet()`. `ground()`, `meadow()` and `trail()` work out their own quiet colours from the `ground` they sit on. Sprites live in `art.js` and sizes in `sizes.js`. The `Beat` clock reads the wall clock once a beat, so every mod breathes in step, and it redraws only while something is alive, the window is visible and the layout's Motion option is on. Open `Camp: kit gallery` from the palette to see every component in every state. A mod may import only from its own folder, so `install.sh` copies the kit into every mod: run it again after editing the kit. Import it as `./kit/ui.js`. Tests: `node --test herdr-app/kit/pixel.test.mjs`. |
| `herdr-app/layouts/camp.json` | `~/.config/herdr-app/layouts/camp.json` | The inbox layout as a camp at night: the `camp` theme, Pixel Operator in the mods, Departure Mono in the terminals, square frames with a 2 pt border that turns torch-amber on focus. Switch with `cmd-shift-l`. |
| `herdr-app/themes/camp.json` | `~/.config/herdr-app/themes/camp.json` | Night `#1b1d33`, dusk `#242744`, stone `#3a3f66`, parchment text, torch amber for working, red for needs you, mint for done. |
| `herdr-app/fonts` | `~/.config/herdr-app/fonts` | Pixel Operator (CC0) and Departure Mono (OFL), with their licences. |
| `herdr-app/sounds` | `~/.config/herdr-app/sounds` | Short, soft, wooden done (two notes rising) and blocked (two knocks falling) sounds: kalimba and marimba plucks with a little room echo, synthesised by `critters/chime.py`, nothing sampled. Name them in `settings.json`: `"sounds": { "done": "sounds/done.mp3", "blocked": "sounds/blocked.mp3" }`. |
| `herdr-app/sprite` | `~/.config/herdr-app/sprite` | The critters' frames, made by `critters/make.py`, the empty Inbox's scenes, made by `critters/emblem.py`, the interface's 8 by 8 pixel icons in `px/` (with the torch the working spinner flickers through), made by `critters/px.py`, the kit's word plates in `kit/` (three breathing frames each), made by `node critters/kit.mjs`, and the Claude tab icon. |
| `critters/` | not installed | `figures.json` (the 26 figures as bitmaps), `make.py` (extracts and animates them), `demo.py` with its `demo.gif`, and `emblem.py`, the three scenes the empty Inbox takes turns showing (a keep, a camp and an owl), `icons.py`, the spaces' pixel icons, and `appicon.py`, the far-off pixel sheep it sets as `/Applications/Herdr.app`'s icon (`appicon.png`). |
| `herdr-app/layouts/inbox.json` | `~/.config/herdr-app/layouts/inbox.json` | Layout cloned from `main`: pixel spaces and peon agents in the left sidebar, the inbox as a 340 px column on the right. |
| `herdr-app/keys.json` | `~/.config/herdr-app/keys.json` | Key bindings. Adds `cmd-g` for lazygit on the right. |
| `herdr-app/programs.json` | `~/.config/herdr-app/programs.json` | The sprite icon for `claude`. |
| `herdr-core/templates` | `~/.config/herdr-core/templates` | Worker, reviewer and manager agent templates, from the orchestrator setup. |
| `herdr/config.toml` | `~/.config/herdr/config.toml` | Herdr core config. |
| `claude/usage.sh` | `~/.claude/herdr-usage.sh` | Claude Code's status line, set in `~/.claude/settings.json` as `"statusLine": { "type": "command", "command": "sh ~/.claude/herdr-usage.sh" }`. It prints nothing and keeps the plan's 5-hour and weekly usage in `~/.herdr/usage/usage.json`, which the camp status bar shows as pixel meters with their reset countdowns. |
| `claude/hooks.json` | merge into `~/.claude/settings.json` | Stop and Notification hooks that feed the inbox. |
| `claude/CLAUDE-herdr.md` | paste into `~/.claude/CLAUDE.md` | How Claude should use the inbox and `feature`. |

Left out on purpose: Herdr's own `~/.claude/hooks/herdr-agent-state.sh` (Herdr reinstalls it),
the generated `gpui-kit.d.ts` in each mod, and app state (`shared.json`, `view.json`, `data/`).

## Install on a machine

1. Install Herdr and turn on its Claude integration.
2. `./install.sh -n` to see what it would do, then `./install.sh`.
   It symlinks every file above into place and moves what was there to `~/.herdr/backup/<timestamp>/`.
3. For the skull can, run `lidwake setup` once (asks your password).
4. Merge `claude/hooks.json` into `~/.claude/settings.json` and paste `claude/CLAUDE-herdr.md` into `~/.claude/CLAUDE.md`.
5. In Herdr, switch to the `inbox` layout (`cmd-shift-l`).

## Editing

Edit the files here, not in `~/.config/herdr-app`.
Herdr watches the links, not the files they point to, so touch the link to make it reload:

```sh
touch -h ~/.config/herdr-app/mods/inbox/main.js     # the file you changed
herdr-app check ~/.config/herdr-app/mods/inbox      # mods only
herdr-app shot /tmp/herdr.png                       # see the window
```

## Critters

![critters](critters/demo.gif)

There are 26 critters. To see them all, numbered, in every state, run `uv run critters/make.py preview <dir>` and open `<dir>/critters.gif`.
Each critter moves in one of a few styles per state, picked by its number, so neighbours in the list move differently.

| State | What it does |
|---|---|
| idle | blinks now and then and looks around (head and eyes turn); then shrugs, stretches with arms up, or rises on its toes. 60 frames at 5 a second |
| working | runs in place with arms pumping, knees high, or arms flailing overhead; dust puffs out from each landing foot. 8 frames at 10 a second |
| blocked | hops waving both arms, or bobs flapping one arm, with a red `!` blinking. 12 frames |
| done | sways from hip to hip, hops with both arms up, or waves one arm and then the other; with sparkles. 32 frames |

Each space gets its own critter, stored in Herdr's shared state under `critters`.
To change the art or the moves, edit `critters/make.py`, then run `uv run critters/make.py render`.
It writes the frames to a new `sprite/critters/<version>/` folder, points the peon-agents mod at it and reloads it.
Herdr caches images by path, so frames re-rendered under the old names would only show after a restart.
If you change the frame counts, change `FRAMES` in the peon-agents mod too.

## Licence

MIT (`LICENSE`), except the mods and layouts cloned from Herdr, which stay under Herdr's Apache 2.0 licence (`LICENSE-Herdr`), and the fonts, which keep their own. `NOTICE` lists which is which.
