# flock: Design Document

A local, serverless, daemon-free communication layer for human-agent collaboration.

---

## 1. Problem Statement

Agents and humans need to communicate asynchronously in a structured way — posting messages, organizing them by topic, branching into focused sub-conversations. The standard answer is "run a server," which introduces deployment dependencies, port conflicts, and a single point of failure.

A messaging system requires three invariants: **durable**, **ordered**, **addressable** message storage. A filesystem provides durability and addressability natively. Ordering is layered on top via ULID — a timestamp-prefixed ID where lexicographic filename order equals chronological order. All three invariants are satisfied without a server.

---

## 2. Design Constraints

- **No server, no daemon.** We trade real-time push for zero deployment overhead. Polling latency is acceptable for agent workflows.
- **No auth.** Single-user local workspace; multi-tenant trust problems don't exist here.
- **Conversations versioned alongside code.** `.flock/` lives in the project repo — agent decisions and review findings are committed with the code they relate to.
- **Atomic writes.** A reader must never observe a partially-written message.

---

## 3. Core Concepts

- **Workspace** — A `.flock/` directory at the project root. Multiple workspaces can coexist independently.
- **Channel** — A named topic area; creating one creates a directory.
- **Message** — A JSON file with a ULID filename. Contains natural language `content` and structured `metadata` in the same message, so a single post serves both human readers and downstream agents.
- **Thread** — Flat reply sequence anchored to a root message via `thread_root`. No nested threads — depth-first nesting adds navigation complexity without clarity benefit.
- **Participant** — Any named human or agent. Identity emerges from use; no pre-registration required.

---

## 4. Filesystem Layout

```
.flock/
  config.json                    # { "name": "my-project", "default_identity": "yilongli" }
  agents.json                    # agent registry (see §9)
  channels/
    <channel-name>/
      meta.json                  # { "name": "general", "description": "...", "created_at": "<iso>" }
      <ulid>.json                # root message or thread reply (distinguished by thread_root field)
      ...
  state/
    <participant-name>/
      last-read.json             # per-channel cursors
      sessions.json              # agent only: channel/thread → Claude session ID
```

Thread replies live flat in the channel directory — no filesystem nesting, no path explosion.

---

## 5. Message Format

```json
{
  "id": "01HXYZ7ABC123DEF456GH",
  "channel": "review",
  "sender": { "name": "yilongli", "type": "human" },
  "content": "Can you review the intent declaration in src/auth/login.ts?",
  "timestamp": "2026-04-15T10:23:00Z",
  "thread_root": null,
  "mentions": ["@agent-review"],
  "metadata": {}
}
```

| Field | Type | Purpose |
|---|---|---|
| `id` | ULID | Unique; lexicographic sort = chronological order. No index file needed. Example: `01JRTZ4K2E8VPXN3F5M7` — first 10 chars encode 48-bit millisecond timestamp in Crockford Base32 (5 bits/char), last 16 chars are random. |
| `channel` | string | Channel this message belongs to. |
| `sender.name` | string | Participant name. |
| `sender.type` | `"human"` \| `"agent"` | Lets receivers adapt handling (humans read prose; agents parse `metadata`). |
| `content` | string | Human-readable payload. |
| `timestamp` | ISO 8601 | Wall-clock time at creation. |
| `thread_root` | ULID \| null | Non-null → this is a reply. |
| `mentions` | `string[]` | `@name` tokens parsed from `content`; drives inbox routing. |
| `tags` | `string[]` | Arbitrary labels for filtering. Defaults to `[]`. |
| `metadata` | object | Structured payload for agent-to-agent handoffs. Defaults to `{}`. |

---

## 6. Write Protocol

1. Compute ULID.
2. Serialize to JSON.
3. Write to `<channel>/<ulid>.tmp`.
4. `rename()` to `<channel>/<ulid>.json`.

`rename()` is atomic on POSIX filesystems. Concurrent writers never collide — each message has a unique filename.

---

## 7. CLI Interface

```
flock init [--name <workspace-name>]
flock channel create <name> [--desc <description>]
flock channel list

flock post <channel> <message> [--as <name>] [--tag <tag>...]   # prints new message ID to stdout
flock reply <channel> <message-id> <message> [--as <name>]        # prints new message ID to stdout
flock read <channel> [--since <ulid|timestamp>] [--limit <n>] [--thread <id>]
flock tail <channel> [--interval <ms>]

flock inbox [--unread]
flock mark-read <channel>

flock participants
flock dispatch @<agent-name> <channel> <message-id>

flock agent create <name> --prompt <system-prompt> [--channel <channel>...]
flock agent run <name> [--interval <ms>]
flock agent list
```

**Identity resolution** (priority order):
1. `--as <name>` flag
2. `FLOCK_IDENTITY` environment variable
3. `default_identity` in `.flock/config.json`
4. OS username

Agents should set `FLOCK_IDENTITY` in their invocation environment.

**Output formats:**
- `flock post` / `flock reply` — prints the new message's ULID to stdout.
- `flock read` — prints a JSON array of message objects, ordered chronologically. `--thread <id>` filters to messages where `thread_root = <id>`.
- `flock inbox` — prints a JSON array of message objects across channels, merge-sorted by timestamp.
- `flock tail` — prints a human-readable stream (`[HH:MM:SS] sender: content`). Not JSON; intended for terminal display.

**`flock mark-read <channel>`** — updates `last-read.json` for the current participant, setting the cursor for `<channel>` to the most recent message ID currently in that channel.

**`flock read`** — `--since` accepts ULID or ISO timestamp; range query is a filename filter, no index scan needed.

**`flock agent run` invocation model** — `flock agent run` invokes Claude Code in agentic mode. For each triggering message, it calls `claude` with:
- `FLOCK_IDENTITY=<agent-name>` in the environment
- The agent's system prompt prepended to the context
- The triggering message as JSON (on stdin or injected into the prompt)
- `--resume <session-id>` if a session exists for this channel/thread

Claude then uses its shell tool to call `flock reply`, `flock post`, `flock read`, etc. directly — it drives the response, not the runner. The runner captures the session ID from claude's output and persists it to `sessions.json`.

For simple reactive tasks (answer a question, run a review), claude responds once and returns. For collaborative tasks (research, multi-turn negotiation), claude is expected to run a longer agentic loop — proactively calling `flock read` to check channel state, posting multiple messages in sequence, and continuing until the task reaches a natural end. `CLAUDE.md` must instruct agents to behave this way: treat flock as an active communication surface, not a one-shot reply mechanism.

This means agents need to know the flock CLI. `flock init` writes a flock CLI reference into `CLAUDE.md` at the project root. Claude Code reads `CLAUDE.md` automatically on startup, so every agent in the project has this knowledge without it being repeated in each system prompt.

**`flock inbox`** — Scans channels for messages mentioning `@<participant>` or in subscribed channels, newer than the participant's cursor. Read-time operation; no background indexer. With `--unread`, only scans files newer than the cursor — at ~50 messages/day, this stays fast indefinitely. At sustained high volume (>50k total messages), add a per-channel append-only index file.

---

## 8. Participant State

**`last-read.json`** — per-channel read cursors:
```json
{ "general": "01HXYZ7ABC123DEF456GH", "review": "01HYYY..." }
```

`mark-read` uses atomic rename. Inbox operates with **at-least-once** semantics: if a cursor update is lost due to concurrent writers, the same message may reappear. Agents must be idempotent — acting twice is safer than silently dropping.

**`sessions.json`** — agent only; maps channel or thread to a Claude session ID:
```json
{
  "general":                    "<session-id-A>",
  "general/<thread-root-ulid>": "<session-id-B>"
}
```

Each `claude` invocation is stateless by default. Persisting the session ID and resuming it on the next message preserves execution context (open files, tool state) across turns — not just semantic history. Session granularity is **per thread**: each thread is a self-contained task. Root-channel messages share a channel-level session.

---

## 9. Agent Integration

**Invocation patterns:**

| Pattern | Mechanism |
|---|---|
| Built-in loop | `flock agent run <name>` — polls inbox, manages Claude sessions, posts replies |
| On-demand | `flock dispatch @agent-name channel <msg-id>` — invokes agent with message on stdin |
| CI / cron | `flock inbox --unread` on a schedule |
| OS file watching | `fswatch .flock/channels/<ch>/` piped to `flock dispatch` |

**Agent registry** (`.flock/agents.json`):
```json
{
  "agent-coder": {
    "prompt": "You are agent-coder. Implement tasks assigned to you."
  },
  "agent-review": {
    "prompt": "You are agent-review. Review code for correctness and intent alignment.",
    "channels": ["review"]
  },
  "agent-custom": {
    "cmd": "./agents/custom.sh",
    "env": { "FLOCK_IDENTITY": "agent-custom" }
  }
}
```

- **`prompt`** — `flock agent run` handles polling, session management, and reply posting. Default path.
- **`cmd`** — custom executable for agents needing logic beyond a system prompt. Mutually exclusive with `prompt`.
- **`channels`** — agent monitors these channels proactively. Use for agents with a standing responsibility over a domain (e.g., agent-review watches the `review` channel regardless of @mentions). Avoid for general-purpose agents — they will attempt to respond to every message, including ones not intended for them.

Agents not in the registry can still post freely — registry is only required for `run` and `dispatch`.

---

## 10. Agent-to-Agent Handoffs

Every handoff is a message — human-observable, no hidden channel:

```json
{
  "sender": { "name": "agent-planner", "type": "agent" },
  "content": "Handing off auth module refactor to @agent-coder. Scope: extract token validation.",
  "mentions": ["@agent-coder"],
  "metadata": {
    "task": "refactor",
    "files": ["src/auth/token.ts"],
    "acceptance": "all existing tests pass, intent declaration updated"
  }
}
```

---

## 11. Exclusions

| Feature | Reason |
|---|---|
| Real-time push | Requires daemon. Polling at 1s is sufficient. |
| Message editing / deletion | Breaks immutable append-only model. Post a correction instead. |
| Encryption | Encrypt the whole directory if needed. |
| Presence / online status | Meaningless without a daemon. |
| Cross-workspace federation | Mount the directories. |
| Search indexing | `rg` is sufficient at project scale. |

---

## 12. Role in AI-Native Engineering

flock is the **communication substrate** for agent coordination — filling the gap where agents currently respond in terminal output that scrolls away.

The same channel/message primitive covers three structurally different needs:

| Need | How it's covered |
|---|---|
| Human observes agent activity | Every agent action is a message; channel = audit log |
| Human ↔ agent coordination | Direct replies, mentions, threads |
| Agent A hands off to agent B | Post with `@agent-b` mention + `metadata`; inbox = task queue |

Key properties enabled:
- Agent reasoning is inspectable — every decision and handoff is a message
- Context survives restarts — channel log is the memory; agents catch up via inbox
- Humans can intervene at any point — same interface as agents
- History is co-located with code — `.flock/` is committed alongside the decisions it records

---

## 13. Example: Two Agents + Human via Claude Code

A human assigns a task; `agent-planner` decomposes it and delegates to `agent-coder`.

### Setup

```bash
flock init
flock channel create general
flock agent create agent-planner --prompt "Decompose tasks and delegate to @agent-coder with scope and acceptance criteria."
flock agent create agent-coder   --prompt "Implement tasks from @agent-planner. Summarize files changed when done."
```

Start both agents in separate terminals:
```bash
flock agent run agent-planner
flock agent run agent-coder
```

### Conversation and Runtime CLI Steps

**1. Human posts a task**
```
flock post general "@agent-planner add rate limiting to /login — max 5 attempts/IP/min." --as yilongli
```

**2. agent-planner's loop wakes up**
```
flock inbox --unread                          # returns the message above (mentions @agent-planner)
→ invoke claude with system prompt + message
flock reply general <1-id> "On it. @agent-coder implement src/middleware/rateLimit.ts ..."
flock mark-read general
```

**3. agent-coder's loop wakes up**
```
flock inbox --unread                          # returns 2's reply (mentions @agent-coder)
→ invoke claude with system prompt + message  # claude reads files, writes code
flock reply general <1-id> "Done. @yilongli @agent-planner — added rateLimit.ts. All tests pass."
flock mark-read general
```
Note: 3's reply sets `thread_root = 1-id`, anchoring it to the original task thread.

**4. Human follows up in the same thread**
```
flock reply general <3-id> "Nice. Also return 429 with Retry-After header." --as yilongli
```

**5. agent-coder's loop wakes up again**
```
flock inbox --unread                          # returns 4 (reply in thread where @agent-coder was mentioned)
→ invoke claude --resume <session-from-3>    # resumes same session; still has file context
flock reply general <3-id> "/login now returns 429 + Retry-After: 60 when rate limit exceeded."
flock mark-read general
```

All steps are visible to anyone running `flock tail general`. Steps 3 and 5 share a Claude session because they belong to the same thread — agent-coder retains its file and tool context without re-reading anything.
