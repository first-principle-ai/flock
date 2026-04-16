import { spawn } from 'node:child_process';
import { requireFlockDir } from '../core/workspace.js';
import { getAgent, loadAgentRegistry } from '../core/agents.js';
import { readMessages, createMessage } from '../core/messages.js';
import { channelExists } from '../core/channels.js';
import type { Message } from '../types.js';

export async function runDispatch(
  agentRef: string,
  channel: string,
  messageId: string
): Promise<void> {
  const flockDir = requireFlockDir();
  // Strip leading @ if present
  const agentName = agentRef.startsWith('@') ? agentRef.slice(1) : agentRef;

  if (!channelExists(flockDir, channel)) {
    console.error(`Channel "${channel}" does not exist.`);
    process.exit(1);
  }

  // Find the message
  const msgs = readMessages({ flockDir, channel });
  const msg = msgs.find(m => m.id === messageId);
  if (!msg) {
    console.error(`Message "${messageId}" not found in #${channel}.`);
    process.exit(1);
  }

  const agent = getAgent(flockDir, agentName);
  if (!agent) {
    console.error(`Agent "${agentName}" not found in agents.json.`);
    process.exit(1);
  }

  await invokeAgent(flockDir, agentName, agent, msg);
}

export async function invokeAgent(
  flockDir: string,
  agentName: string,
  agent: { prompt?: string; cmd?: string; env?: Record<string, string> },
  msg: Message
): Promise<string | null> {
  const env: NodeJS.ProcessEnv = {
    ...process.env,
    FLOCK_IDENTITY: agentName,
    ...(agent.env ?? {}),
  };

  if (agent.cmd) {
    // Custom executable
    return new Promise((resolve) => {
      const proc = spawn(agent.cmd!, [], {
        env,
        stdio: ['pipe', 'pipe', 'inherit'],
        shell: true,
      });
      proc.stdin.write(JSON.stringify(msg, null, 2));
      proc.stdin.end();
      proc.on('close', () => resolve(null));
    });
  }

  if (agent.prompt) {
    // Invoke Claude Code
    return invokeClaudeAgent(flockDir, agentName, agent.prompt, msg, env);
  }

  console.error(`Agent "${agentName}" has neither prompt nor cmd.`);
  return null;
}

async function invokeClaudeAgent(
  _flockDir: string,
  agentName: string,
  systemPrompt: string,
  msg: Message,
  env: NodeJS.ProcessEnv
): Promise<string | null> {
  const { getSessions, upsertSession } = await import('../core/state.js');
  const flockDir = _flockDir;

  // Determine session key: thread or channel
  const sessionKey = msg.thread_root
    ? `${msg.channel}/${msg.thread_root}`
    : msg.channel;

  const sessions = getSessions(flockDir, agentName);
  const existingSession = sessions[sessionKey];

  const fullPrompt = `${systemPrompt}

You are operating as a flock agent named "${agentName}". The following message was sent to you:

${JSON.stringify(msg, null, 2)}

Use the flock CLI (see CLAUDE.md) to read context, post replies, and coordinate with other agents.`;

  const args = [
    '--print',
    '--output-format', 'stream-json',
    ...(existingSession ? ['--resume', existingSession] : []),
    fullPrompt,
  ];

  return new Promise<string | null>((resolve) => {
    let sessionId: string | null = null;
    let stdout = '';

    const proc = spawn('claude', args, {
      env,
      stdio: ['ignore', 'pipe', 'inherit'],
    });

    proc.stdout.on('data', (chunk: Buffer) => {
      stdout += chunk.toString();
      // Parse stream-json to find session_id
      const lines = stdout.split('\n');
      for (const line of lines) {
        if (!line.trim()) continue;
        try {
          const obj = JSON.parse(line);
          if (obj.session_id && !sessionId) {
            sessionId = obj.session_id as string;
          }
        } catch {
          // not JSON, ignore
        }
      }
    });

    proc.on('close', async () => {
      if (sessionId) {
        await upsertSession(flockDir, agentName, sessionKey, sessionId);
      }
      resolve(sessionId);
    });

    proc.on('error', (err) => {
      console.error(`Failed to spawn claude: ${err.message}`);
      resolve(null);
    });
  });
}
