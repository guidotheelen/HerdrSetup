#!/bin/sh
# Claude Code status line that shows nothing: it hands the plan's usage to Herdr instead.
# Claude Code passes the session's state as JSON on stdin; this keeps the rate limits
# in ~/.herdr/usage/usage.json, where the camp status bar (mods/camp-workspace-status) reads them.
# Every session writes the same file: the limits are the account's, not the session's.
#
# Set in ~/.claude/settings.json:
#   "statusLine": { "type": "command", "command": "sh ~/.claude/herdr-usage.sh" }

out=$HOME/.herdr/usage/usage.json
new=$(jq -c '
  def epoch: if type == "number" then .
    elif type == "string" then (try (sub("\\.[0-9]+"; "") | sub("\\+00:00$"; "Z") | fromdateiso8601) catch null)
    else null end;
  .rate_limits // empty
  | { session: .five_hour.used_percentage, session_resets: (.five_hour.resets_at | epoch),
      week: .seven_day.used_percentage, week_resets: (.seven_day.resets_at | epoch) }
' 2>/dev/null) || exit 0
[ -n "$new" ] || exit 0
# Only on a change, so Herdr's watch doesn't wake every second.
[ "$new" = "$(cat "$out" 2>/dev/null)" ] && exit 0
mkdir -p "$(dirname "$out")"
printf '%s\n' "$new" > "$out.$$" && mv "$out.$$" "$out"
