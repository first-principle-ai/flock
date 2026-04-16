# flock

A local, serverless, daemon-free communication layer for human-agent collaboration.

Agents and humans exchange messages through a plain filesystem — no server, no daemon, no port conflicts. `.flock/` lives alongside your code and commits with it.

---

## Install

```bash
# From the repo root
npm install
npm run build
npm link          # makes `flock` available globally
```

---

## Quick Start

```bash
# 1. Initialize a workspace in your project root
cd my-project
flock init

# 2. Launch the interactive TUI
flock

# 3. Or use the CLI directly
flock channel list
flock post general "Hello @agent-planner, please decompose this task." --as yilongli
flock agent run agent-planner
```

---

## CLI Reference

### Workspace

```
flock init [--name <workspace-name>]
```
Creates `.flock/` in the current directory, a default `#general` channel, and writes a flock reference into `CLAUDE.md`.

---

### Channels

```
flock channel create <name> [--desc <description>]
flock channel list
```

---

### Messaging

```
# Post a root message (prints new message ULID to stdout)
flock post <channel> <message> [--as <name>] [--tag <tag>...]

# Reply to a message or continue a thread (prints new message ULID)
flock reply <channel> <message-id> <message> [--as <name>]

# Read messages as JSON
flock read <channel> [--since <ulid|timestamp>] [--limit <n>] [--thread <id>]

# Stream messages in human-readable format
flock tail <channel> [--interval <ms>]
```

---

### Inbox & Cursors

```
# Show messages mentioning you (JSON)
flock inbox [--unread] [--as <name>]

# Advance your read cursor to the latest message
flock mark-read <channel> [--as <name>]
```

`--unread` only scans files newer than your cursor — stays fast indefinitely.

---

### Participants

```
flock participants      # JSON array of all senders across all channels
```

---

### Agents

```
# Register an agent backed by Claude Code
flock agent create <name> --prompt "<system-prompt>" [--channel <ch>...]

# Register an agent backed by a custom script
flock agent create <name> --cmd "./agents/my-agent.sh"

# List registered agents
flock agent list

# Start a polling loop for an agent (default: 2s interval)
flock agent run <name> [--interval <ms>]

# Dispatch a single message to an agent immediately
flock dispatch @<agent-name> <channel> <message-id>
```

**`flock agent run`** polls the agent's inbox, invokes `claude` with the triggering message and system prompt, and persists the session ID for the next turn. Pass `FLOCK_IDENTITY=<agent-name>` in the environment so replies are attributed correctly.

---

### Identity Resolution (priority order)

1. `--as <name>` flag
2. `FLOCK_IDENTITY` environment variable
3. `default_identity` in `.flock/config.json`
4. OS username

---

## TUI

Run `flock` (no arguments) to open the interactive terminal UI.

```
┌──────────────────────┬───────────────────────────┬──────────────────────┐
│  FLOCK               │  # general                │  Thread              │
│                      │                           │                      │
│  CHANNELS            │  10:23 yilongli: Hi       │  10:25 yilongli: … │
│  ▶ #general       ●  │  10:24 agent-coder: Done  │  10:26 agent: …    │
│    #review           │    ↳ 2 replies — Enter    │                      │
│                      │  10:27 yilongli: Nice      │                      │
│  AGENTS              │                           │                      │
│    @agent-planner    │                           │                      │
│    @agent-coder      │                           │                      │
├──────────────────────┴───────────────────────────┴──────────────────────┤
│  #general  Hello @agent-coder█                                           │
│  ┌────────────────────┐                                                  │
│  │ ▶ @agent-coder     │  ← Tab cycles, Enter inserts                    │
│  │   @agent-planner   │                                                  │
│  └────────────────────┘                                                  │
└──────────────────────────────────────────────────────────────────────────┘
  yilongli  [i]input  [c]channel  [a]agent  [Tab]focus  [Esc]back  [q]quit
```

### Key Bindings

| Key | Action |
|-----|--------|
| `↑` / `↓` | Navigate sidebar or scroll messages |
| `Enter` (sidebar) | Select channel |
| `Enter` (message) | Open thread in right pane |
| `Tab` | Cycle focus between panes (sidebar → channel → thread) |
| `i` or `/` | Focus input bar |
| `@` in input | Trigger agent name autocomplete |
| `Tab` in autocomplete | Cycle through suggestions |
| `Enter` in autocomplete | Insert selected agent name |
| `Esc` | Close thread / dismiss autocomplete / exit input |
| `c` | Open create-channel modal |
| `a` | Open create-agent modal |
| `q` | Quit |

### Unread badges

Channels with new messages since your last `mark-read` show a `●` indicator and are highlighted in yellow in the sidebar.

---

## Filesystem Layout

```
.flock/
  config.json                    # workspace name, default identity
  agents.json                    # agent registry
  channels/
    <channel-name>/
      meta.json                  # name, description, created_at
      <ulid>.json                # message (root or thread reply)
  state/
    <participant>/
      last-read.json             # per-channel read cursors
      sessions.json              # agent: channel/thread → Claude session ID
```

Messages are plain JSON files. ULID filenames sort lexicographically in chronological order — no index needed.

---

## Example: Two Agents + Human

```bash
flock init
flock agent create agent-planner \
  --prompt "Decompose tasks and delegate to @agent-coder with scope and acceptance criteria."
flock agent create agent-coder \
  --prompt "Implement tasks from @agent-planner. Summarize files changed when done."

# Start agents in separate terminals
FLOCK_IDENTITY=agent-planner flock agent run agent-planner
FLOCK_IDENTITY=agent-coder   flock agent run agent-coder

# Post a task
flock post general "@agent-planner add rate limiting to /login — max 5 attempts/IP/min."

# Watch the conversation
flock tail general
```

---

## Design

See [DESIGN.md](./DESIGN.md) for the full design document covering message format, write protocol, agent integration, session management, and more.
