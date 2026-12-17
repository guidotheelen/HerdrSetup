#!/bin/sh
# Link this repo's Herdr setup into place, so the repo is the one copy.
# Anything already there (and not already this link) is moved to ~/.herdr/backup/<timestamp>/,
# under its path from $HOME, so no backup lands inside a folder Herdr reads.
#
#   ./install.sh          link everything
#   ./install.sh -n       show what it would do
#
# Not linked, do by hand:
#   - claude/hooks.json      merge its Stop and Notification hooks into ~/.claude/settings.json
#   - claude/CLAUDE-herdr.md paste into ~/.claude/CLAUDE.md
#   - uv run critters/appicon.py  the far-off pixel sheep as Herdr.app's icon; again after each Herdr update
#   - lidwake setup          once, for the skull can: a sudoers rule for pmset disablesleep
set -eu

repo=$(cd "$(dirname "$0")" && pwd)
dry=; [ "${1:-}" = "-n" ] && dry=1
stamp=$(date +%Y%m%d-%H%M%S)
backup=$HOME/.herdr/backup/$stamp

link() {  # link <repo path> <target path>
  src="$repo/$1"; dst=$2
  if [ -L "$dst" ] && [ "$(readlink "$dst")" = "$src" ]; then echo "ok    $dst"; return; fi
  if [ -e "$dst" ] || [ -L "$dst" ]; then
    bak="$backup/${dst#"$HOME"/}"
    echo "back  $dst -> $bak"
    [ -n "$dry" ] || { mkdir -p "$(dirname "$bak")"; mv "$dst" "$bak"; }
  fi
  echo "link  $dst -> $src"
  [ -n "$dry" ] || { mkdir -p "$(dirname "$dst")"; ln -s "$src" "$dst"; }
}

app=$HOME/.config/herdr-app

link bin/inbox                     "$HOME/.local/bin/inbox"
link bin/feature                   "$HOME/.local/bin/feature"
link bin/lidwake                   "$HOME/.local/bin/lidwake"
link claude/usage.sh                "$HOME/.claude/herdr-usage.sh"
link herdr-app/keys.json           "$app/keys.json"
link herdr-app/programs.json       "$app/programs.json"
link herdr-app/layouts/inbox.json  "$app/layouts/inbox.json"
link herdr-app/layouts/camp.json   "$app/layouts/camp.json"
link herdr-app/themes/camp.json    "$app/themes/camp.json"
link herdr-app/fonts               "$app/fonts"
link herdr-app/sounds              "$app/sounds"
link herdr-app/sprite              "$app/sprite"
link herdr-core/templates          "$HOME/.config/herdr-core/templates"
link herdr/config.toml             "$HOME/.config/herdr/config.toml"

# Mods per file: Herdr writes gpui-kit.d.ts into each mod folder itself.
# Herdr refuses to import a module that is a link resolving outside ~/.config/herdr-app (only
# main.js may be one), so a mod with modules in subfolders is copied instead, without a backup of what
# was there: run this again after editing it.
for m in "$repo"/herdr-app/mods/*; do
  name=${m##*/}
  if [ -n "$(find "$m" -mindepth 2 \( -name '*.js' -o -name '*.mjs' \) | head -1)" ]; then
    echo "copy  $app/mods/$name <- $m"
    [ -n "$dry" ] || rsync -a --delete --exclude gpui-kit.d.ts --exclude jsconfig.json --exclude kit --exclude test "$m/" "$app/mods/$name/"
    continue
  fi
  for f in "$m"/*; do
    rel=${f#"$repo"/}
    link "$rel" "$app/${rel#herdr-app/}"
  done
done

# The pixel kit (herdr-app/kit: alphabet, word plates, breathing, frame helpers) as real files in
# every mod's own kit/ folder: a mod may import only from its own folder.
for m in "$repo"/herdr-app/mods/*; do
  name=${m##*/}
  echo "kit   $app/mods/$name/kit"
  [ -n "$dry" ] || rsync -a --delete --exclude gpui-kit.d.ts --exclude "*.test.mjs" "$repo/herdr-app/kit/" "$app/mods/$name/kit/"
done
