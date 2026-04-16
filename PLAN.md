# flock Implementation Plan

## Status Legend
- [ ] Not started
- [x] Done
- [-] In progress

---

## Phase 1: Project Scaffolding

- [ ] `package.json` — dependencies, scripts, bin entry, `"type": "module"`
- [ ] `tsconfig.json` — ESM + React JSX, NodeNext module resolution
- [ ] `.gitignore`
- [ ] Directory structure skeleton

**Key dependencies:**
- `commander` — CLI argument parsing
- `ink` v4 + `react` v18 — TUI
- `chalk` — colored terminal output (non-TUI commands)
- `tsx` — dev runner (no compile step during dev)

---

## Phase 2: Core Types & Utilities

- [ ] `src/types.ts` — all TypeScript interfaces (`Message`, `Channel`, `Agent`, `WorkspaceConfig`, `AgentRegistry`, `LastRead`, `Sessions`)
- [ ] `src/core/ulid.ts` — ULID generation (48-bit ms timestamp + 80-bit random, Crockford Base32)
- [ ] `src/core/workspace.ts` — locate `.flock/` (walk up from cwd), path helpers
- [ ] `src/core/fs.ts` — `atomicWrite(path, content)` via `.tmp` + `rename`
- [ ] `src/core/identity.ts` — identity resolution: `--as` → `FLOCK_IDENTITY` → `config.json` → `os.userInfo()`
- [ ] `src/core/messages.ts` — `createMessage()`, `readMessages()`, `readThread()`
- [ ] `src/core/channels.ts` — `listChannels()`, `createChannel()`, `channelExists()`
- [ ] `src/core/agents.ts` — `listAgents()`, `getAgent()`, `createAgent()`, `saveAgentRegistry()`
- [ ] `src/core/state.ts` — `getLastRead()`, `setLastRead()`, `getSessions()`, `setSessions()`

---

## Phase 3: CLI Commands

- [ ] `src/cli.ts` — Commander root, sub-commands wired up
- [ ] `src/commands/init.ts` — create `.flock/`, `config.json`, `agents.json`, default `general` channel, write flock CLI reference into `CLAUDE.md`
- [ ] `src/commands/channel.ts` — `channel create <name>`, `channel list`
- [ ] `src/commands/post.ts` — write root message, print ULID to stdout
- [ ] `src/commands/reply.ts` — write thread reply (`thread_root` set), print ULID to stdout
- [ ] `src/commands/read.ts` — print JSON array; `--since`, `--limit`, `--thread` filters
- [ ] `src/commands/tail.ts` — poll loop, `[HH:MM:SS] sender: content` format
- [ ] `src/commands/inbox.ts` — scan channels for `@<participant>` mentions newer than cursor; `--unread` flag
- [ ] `src/commands/markRead.ts` — update `last-read.json` cursor for channel
- [ ] `src/commands/participants.ts` — list unique senders across all channels
- [ ] `src/commands/dispatch.ts` — `dispatch @<agent> <channel> <msg-id>`, invoke agent with message on stdin
- [ ] `src/commands/agent.ts` — `agent create`, `agent list`, `agent run` (polling loop + Claude invocation)

---

## Phase 4: `flock agent run` — Claude Integration

- [ ] Poll `inbox --unread` on interval (default 2 s)
- [ ] For each triggering message: build Claude invocation
  - `FLOCK_IDENTITY=<agent-name>` in env
  - system prompt prepended
  - triggering message as JSON in prompt
  - `--resume <session-id>` if session exists for channel/thread
- [ ] Capture session ID from Claude stdout, persist to `sessions.json`
- [ ] Mark channel read after successful invocation
- [ ] Graceful shutdown on `SIGINT`

---

## Phase 5: TUI

### Layout (3-pane when thread open, 2-pane otherwise)
```
┌────────────┬──────────────────────┬──────────────────────┐
│ Channels   │  # general           │  Thread (if open)    │
│ > #general │                      │                      │
│   #review  │  10:23 yilongli: Hi  │  10:25 reply1        │
│            │  10:24 agent: Done   │  10:26 reply2        │
│ Agents     │    [2 replies] ↵     │                      │
│  ag-plan   │  10:27 human: Nice   │                      │
│  ag-code   │                      │                      │
├────────────┴──────────────────────┴──────────────────────┤
│ > message text @ag█                                       │
│   ┌──────────────┐                                        │
│   │ @agent-code  │ ← Tab cycles, Enter picks              │
│   │ @agent-plan  │                                        │
│   └──────────────┘                                        │
└───────────────────────────────────────────────────────────┘
```

### TUI Files
- [ ] `src/tui/index.tsx` — `render(<App />)` entry
- [ ] `src/tui/App.tsx` — root state, keyboard dispatch, layout shell
- [ ] `src/tui/components/Sidebar.tsx` — channel list + agent list; arrow keys navigate, Enter selects
- [ ] `src/tui/components/ChannelPane.tsx` — scrollable message list; Enter on message → open thread
- [ ] `src/tui/components/ThreadPane.tsx` — thread messages for selected root; Esc closes
- [ ] `src/tui/components/Message.tsx` — single message row (`[HH:MM] sender: content`, thread reply count badge)
- [ ] `src/tui/components/InputBar.tsx` — text input, shows target (`#channel` or `↳ thread`), sends on Enter
- [ ] `src/tui/components/AutoComplete.tsx` — floating suggestion list above input; shown when `@` typed, Tab cycles, Enter inserts
- [ ] `src/tui/components/CreateChannelModal.tsx` — modal overlay; `c` key triggers
- [ ] `src/tui/components/CreateAgentModal.tsx` — modal: name + system prompt fields; `a` key triggers
- [ ] `src/tui/hooks/useMessages.ts` — polling hook (1 s interval), returns messages for channel
- [ ] `src/tui/hooks/useThreadMessages.ts` — polling hook for thread messages
- [ ] `src/tui/hooks/useAgentNames.ts` — returns agent names from `agents.json` for autocomplete

### TUI Key Bindings
| Key | Action |
|-----|--------|
| `↑` / `↓` | Navigate sidebar (when sidebar focused) or scroll messages |
| `Enter` (sidebar) | Select channel |
| `Enter` (message) | Open thread in right pane |
| `Esc` | Close thread pane / close modal / deselect |
| `Tab` | Cycle @ autocomplete (when suggestion shown) |
| `Enter` (autocomplete) | Insert selected agent name |
| `c` | Open create-channel modal |
| `a` | Open create-agent modal |
| `/` or `i` | Focus input bar |
| `q` | Quit |

---

## Phase 6: Entry Point & Build

- [ ] `src/index.ts` — `if (no args) → tui; else → cli`
- [ ] Build script (`tsc`) producing `dist/`
- [ ] `bin/flock` shim that calls `dist/index.js`
- [ ] `npm link` / install instructions in README

---

## Phase 7: Polish & Docs

- [ ] `README.md` — install, init, quick-start, TUI key bindings
- [ ] Error handling: missing workspace, unknown channel, missing agent
- [ ] TUI: auto-refresh badge when new messages arrive in non-focused channel
- [ ] `flock init` writes comprehensive `CLAUDE.md` with full CLI reference

---

## Discovered During Implementation

*(tasks added here as implementation proceeds)*
