// ─── Message ────────────────────────────────────────────────────────────────

export interface Sender {
  name: string;
  type: 'human' | 'agent';
}

export interface Message {
  id: string;
  channel: string;
  sender: Sender;
  content: string;
  timestamp: string;
  thread_root: string | null;
  mentions: string[];
  tags: string[];
  metadata: Record<string, unknown>;
}

// ─── Channel ─────────────────────────────────────────────────────────────────

export interface ChannelMeta {
  name: string;
  description: string;
  created_at: string;
}

// ─── Workspace ───────────────────────────────────────────────────────────────

export interface WorkspaceConfig {
  name: string;
  default_identity: string;
}

// ─── Agents ──────────────────────────────────────────────────────────────────

export interface AgentDef {
  prompt?: string;
  cmd?: string;
  env?: Record<string, string>;
  channels?: string[];
}

export type AgentRegistry = Record<string, AgentDef>;

// ─── Participant State ────────────────────────────────────────────────────────

/** Maps channel name → last-read message ULID */
export type LastRead = Record<string, string>;

/** Maps "channel" or "channel/<thread-root-ulid>" → Claude session ID */
export type Sessions = Record<string, string>;
