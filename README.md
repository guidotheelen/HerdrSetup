# Herdr setup

One Herdr space per feature, each with its own git worktree and Claude session.
Every session reports to one Inbox in Herdr's sidebar. There is no orchestrator session.

## What is here

| Path | Lives at | What it does |
|---|---|---|
| `bin/feature` | `~/.local/bin/feature` | `feature start <name> "<task>"` makes worktree `../<repo>-worktrees/<name>` on `feat/<name>` and opens a Herdr space with Claude in it. `feature ls`, `feature done <name>`. |
| `bin/inbox` | `~/.local/bin/inbox` | Messages as JSON files in `~/.herdr/inbox/`. `inbox post`, `ls`, `read`, `rm`, `prune`, plus the Claude Code `hook-stop` and `hook-notify` hooks. |
| `herdr-app/mods/inbox` | `~/.config/herdr-app/mods/inbox` | Sidebar mod that draws the inbox. A click jumps to the session's terminal, a chip opens its link. |
| `herdr-app/mods/peon-agents` | `~/.config/herdr-app/mods/peon-agents` | Agents list, cloned from Herdr's `agents` mod, with an animated white sprite per Claude agent. |
| `herdr-app/sprite` | `~/.config/herdr-app/sprite` | Sprite frames (idle, working, blocked, done) and the Claude icon. |
| `herdr-app/layouts/inbox.json` | `~/.config/herdr-app/layouts/inbox.json` | Layout cloned from `main`: spaces and peon agents in the left sidebar, the inbox as a 340 px column on the right. |
| `herdr-app/keys.json` | `~/.config/herdr-app/keys.json` | Key bindings. Adds `cmd-g` for lazygit on the right. |
| `herdr-app/programs.json` | `~/.config/herdr-app/programs.json` | The sprite icon for `claude`. |
| `herdr-core/templates` | `~/.config/herdr-core/templates` | Worker, reviewer and manager agent templates, from the orchestrator setup. |
| `herdr/config.toml` | `~/.config/herdr/config.toml` | Herdr core config. |
| `claude/hooks.json` | merge into `~/.claude/settings.json` | Stop and Notification hooks that feed the inbox. |
| `claude/CLAUDE-herdr.md` | paste into `~/.claude/CLAUDE.md` | How Claude should use the inbox and `feature`. |

Left out on purpose: Herdr's own `~/.claude/hooks/herdr-agent-state.sh` (Herdr reinstalls it),
the generated `gpui-kit.d.ts` in each mod, and app state (`shared.json`, `view.json`, `data/`).

## Install on a machine

1. Install Herdr and turn on its Claude integration.
2. `./install.sh -n` to see what it would do, then `./install.sh`.
   It symlinks every file above into place and moves what was there to `~/.herdr/backup/<timestamp>/`.
3. Merge `claude/hooks.json` into `~/.claude/settings.json` and paste `claude/CLAUDE-herdr.md` into `~/.claude/CLAUDE.md`.
4. In Herdr, switch to the `inbox` layout (`cmd-shift-l`).

## Editing

Edit the files here, not in `~/.config/herdr-app`.
Herdr watches the links, not the files they point to, so touch the link to make it reload:

```sh
touch -h ~/.config/herdr-app/mods/inbox/main.js     # the file you changed
herdr-app check ~/.config/herdr-app/mods/inbox      # mods only
herdr-app shot /tmp/herdr.png                       # see the window
```
