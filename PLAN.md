# flock Implementation Plan

## Status Legend
- [ ] Not started
- [x] Done
- [-] In progress

---

## Phase 1: Project Scaffolding

- [x] `package.json` — dependencies, scripts, bin entry, `"type": "module"`
- [x] `tsconfig.json` — ESM + React JSX, NodeNext module resolution
- [x] `.gitignore`
- [x] Directory structure skeleton

**Key dependencies:**
- `commander` — CLI argument parsing
- `ink` v4 + `react` v18 — TUI
- `chalk` — colored terminal output (non-TUI commands)
- `tsx` — dev runner (no compile step during dev)

---

## Phase 2: Core Types & Utilities

- [x] `src/types.ts` — all TypeScript interfaces (`Message`, `Channel`, `Agent`, `WorkspaceConfig`, `AgentRegistry`, `LastRead`, `Sessions`)
- [x] `src/core/ulid.ts` — ULID generation (48-bit ms timestamp + 80-bit random, Crockford Base32)
- [x] `src/core/workspace.ts` — locate `.flock/` (walk up from cwd), path helpers
- [x] `src/core/fs.ts` — `atomicWrite(path, content)` via `.tmp` + `rename`
- [x] `src/core/identity.ts` — identity resolution: `--as` → `FLOCK_IDENTITY` → `config.json` → `os.userInfo()`
- [x] `src/core/messages.ts` — `createMessage()`, `readMessages()`, `readThread()`
- [x] `src/core/channels.ts` — `listChannels()`, `createChannel()`, `channelExists()`
- [x] `src/core/agents.ts` — `listAgents()`, `getAgent()`, `createAgent()`, `saveAgentRegistry()`
- [x] `src/core/state.ts` — `getLastRead()`, `setLastRead()`, `getSessions()`, `setSessions()`

---

## Phase 3: CLI Commands

- [x] `src/cli.ts` — Commander root, sub-commands wired up
- [x] `src/commands/init.ts` — create `.flock/`, `config.json`, `agents.json`, default `general` channel, write flock CLI reference into `CLAUDE.md`
- [x] `src/commands/channel.ts` — `channel create <name>`, `channel list`
- [x] `src/commands/post.ts` — write root message, print ULID to stdout
- [x] `src/commands/reply.ts` — write thread reply (`thread_root` set), print ULID to stdout
- [x] `src/commands/read.ts` — print JSON array; `--since`, `--limit`, `--thread` filters
- [x] `src/commands/tail.ts` — poll loop, `[HH:MM:SS] sender: content` format
- [x] `src/commands/inbox.ts` — scan channels for `@<participant>` mentions newer than cursor; `--unread` flag
- [x] `src/commands/markRead.ts` — update `last-read.json` cursor for channel
- [x] `src/commands/participants.ts` — list unique senders across all channels
- [x] `src/commands/dispatch.ts` — `dispatch @<agent> <channel> <msg-id>`, invoke agent with message on stdin
- [x] `src/commands/agent.ts` — `agent create`, `agent list`, `agent run` (polling loop + Claude invocation)

---

## Phase 4: `flock agent run` — Claude Integration

- [x] Poll `inbox --unread` on interval (default 2 s)
- [x] For each triggering message: build Claude invocation
  - `FLOCK_IDENTITY=<agent-name>` in env
  - system prompt prepended
  - triggering message as JSON in prompt
  - `--resume <session-id>` if session exists for channel/thread
- [x] Capture session ID from Claude stdout, persist to `sessions.json`
- [x] Mark channel read after successful invocation
- [x] Graceful shutdown on `SIGINT`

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
- [x] `src/tui/index.tsx` — `render(<App />)` entry
- [x] `src/tui/App.tsx` — root state, keyboard dispatch, layout shell
- [x] `src/tui/components/Sidebar.tsx` — channel list + agent list; arrow keys navigate, Enter selects
- [x] `src/tui/components/ChannelPane.tsx` — scrollable message list; Enter on message → open thread
- [x] `src/tui/components/ThreadPane.tsx` — thread messages for selected root; Esc closes
- [x] `src/tui/components/Message.tsx` — single message row (`[HH:MM] sender: content`, thread reply count badge)
- [x] `src/tui/components/InputBar.tsx` — text input, shows target (`#channel` or `↳ thread`), sends on Enter
- [x] `src/tui/components/AutoComplete.tsx` — floating suggestion list above input; shown when `@` typed, Tab cycles, Enter inserts
- [x] `src/tui/components/CreateChannelModal.tsx` — modal overlay; `c` key triggers
- [x] `src/tui/components/CreateAgentModal.tsx` — modal: name + system prompt fields; `a` key triggers
- [x] `src/tui/hooks/useMessages.ts` — polling hook (1 s interval), returns messages for channel + thread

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

- [x] `src/index.ts` — `if (no args) → tui; else → cli`
- [x] Build script (`tsc`) producing `dist/`
- [x] `bin/flock` shim that calls `dist/index.js`
- [ ] `npm link` / install instructions in README

---

## Phase 7: Polish & Docs

- [-] `README.md` — install, init, quick-start, TUI key bindings
- [ ] TUI: unread-badge on sidebar channels with new messages
- [ ] TUI: channel pane only shows root messages (thread_root === null); replies shown in thread pane only
- [ ] Error handling: missing workspace in TUI (show setup instructions instead of crashing)
- [ ] `flock init` already writes comprehensive `CLAUDE.md` ✓

---

## Discovered During Implementation

- [ ] `dist/` should be in `.gitignore` (currently missing)
- [ ] Sidebar cursor position should reset when channels list changes
- [ ] `flock read --thread` should show the root message first, then replies
- [ ] `sender.type` auto-detection from agent registry works for `post`/`reply`; TUI also fixed
