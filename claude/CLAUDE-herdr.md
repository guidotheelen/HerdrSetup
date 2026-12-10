## Herdr inbox

I work with one Herdr space per feature and read their updates in the Inbox in Herdr's sidebar. There is no orchestrator session.

- In a Herdr terminal (`$HC_TERMINAL_ID` is set), the first line of every reply lands in the Inbox through the Stop hook. Make that first line say what happened.
- Post yourself with `inbox post "<one line>" --kind question|review|blocked|done [--link <PR, work item or pipeline run URL>] [--report <file>]` when something needs me and has a link, or when a long piece of work ends.
- Start a feature with `feature start <name> "<task>"`, which creates a worktree and a space with Claude in it. After the merge, clean it up with `feature done <name>`.
- Merging to main, version bumps, pushes and tags happen only when I say so in that feature's own session.
