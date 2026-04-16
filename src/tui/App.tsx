import React, { useState, useEffect, useCallback } from 'react';
import type { Message } from '../types.js';
import { listChannels } from '../core/channels.js';
import { listAgents } from '../core/agents.js';
import { findFlockDir } from '../core/workspace.js';
import { createChannel } from '../core/channels.js';
import { createAgent } from '../core/agents.js';
import { createMessage } from '../core/messages.js';
import { resolveIdentity } from '../core/identity.js';
import { getAgent } from '../core/agents.js';

import Sidebar from './components/Sidebar.js';
import ChannelPane from './components/ChannelPane.js';
import ThreadPane from './components/ThreadPane.js';
import InputBar from './components/InputBar.js';
import CreateChannelModal from './components/CreateChannelModal.js';
import CreateAgentModal from './components/CreateAgentModal.js';
import { Box, Text, useInput, useApp, useStdout } from 'ink';

export type Focus = 'sidebar' | 'channel' | 'thread' | 'input';

export interface AppState {
  channels: string[];
  agents: string[];
  selectedChannel: string | null;
  selectedThread: Message | null;
  focus: Focus;
  showCreateChannel: boolean;
  showCreateAgent: boolean;
  notification: string | null;
}

// ─── No-workspace splash ──────────────────────────────────────────────────────

function NoWorkspace(): React.ReactElement {
  const { exit } = useApp();
  useInput((input) => { if (input === 'q') exit(); });
  return (
    <Box flexDirection="column" padding={2}>
      <Text bold color="red">No flock workspace found.</Text>
      <Text> </Text>
      <Text>Run the following to create one:</Text>
      <Text color="cyan">  flock init</Text>
      <Text> </Text>
      <Text dimColor>Then re-launch the TUI.  [q] quit</Text>
    </Box>
  );
}

// ─── Main App ─────────────────────────────────────────────────────────────────

export default function App(): React.ReactElement {
  const flockDir = findFlockDir();
  if (!flockDir) return <NoWorkspace />;

  return <AppInner flockDir={flockDir} />;
}

function AppInner({ flockDir }: { flockDir: string }): React.ReactElement {
  const identity = resolveIdentity();

  const [state, setState] = useState<AppState>({
    channels: listChannels(flockDir),
    agents: listAgents(flockDir),
    selectedChannel: null,
    selectedThread: null,
    focus: 'sidebar',
    showCreateChannel: false,
    showCreateAgent: false,
    notification: null,
  });

  const { exit } = useApp();
  const { stdout } = useStdout();
  const termWidth = stdout?.columns ?? 120;
  const termHeight = stdout?.rows ?? 30;

  // Refresh channels/agents list periodically
  useEffect(() => {
    const timer = setInterval(() => {
      setState(s => ({
        ...s,
        channels: listChannels(flockDir),
        agents: listAgents(flockDir),
      }));
    }, 2000);
    return () => clearInterval(timer);
  }, [flockDir]);

  // Auto-dismiss notifications
  useEffect(() => {
    if (!state.notification) return;
    const t = setTimeout(() => setState(s => ({ ...s, notification: null })), 3000);
    return () => clearTimeout(t);
  }, [state.notification]);

  // Global keyboard handler
  useInput((input, key) => {
    if (state.showCreateChannel || state.showCreateAgent) return;

    if (key.escape) {
      if (state.selectedThread) {
        setState(s => ({ ...s, selectedThread: null, focus: 'channel' }));
      } else if (state.focus === 'input') {
        setState(s => ({ ...s, focus: 'channel' }));
      }
      return;
    }

    if (input === 'q' && state.focus !== 'input') {
      exit();
      return;
    }

    if ((input === 'i' || input === '/') && state.focus !== 'input') {
      setState(s => ({ ...s, focus: 'input' }));
      return;
    }

    if (input === 'c' && state.focus !== 'input') {
      setState(s => ({ ...s, showCreateChannel: true }));
      return;
    }

    if (input === 'a' && state.focus !== 'input') {
      setState(s => ({ ...s, showCreateAgent: true }));
      return;
    }

    if (key.tab && state.focus !== 'input') {
      setState(s => {
        const order: Focus[] = [
          'sidebar',
          'channel',
          ...(s.selectedThread ? ['thread' as Focus] : []),
        ];
        const idx = order.indexOf(s.focus);
        return { ...s, focus: order[(idx + 1) % order.length] };
      });
    }
  });

  const selectChannel = useCallback((ch: string) => {
    setState(s => ({
      ...s,
      selectedChannel: ch,
      selectedThread: null,
      focus: 'channel',
    }));
  }, []);

  const openThread = useCallback((msg: Message) => {
    setState(s => ({ ...s, selectedThread: msg, focus: 'thread' }));
  }, []);

  const closeThread = useCallback(() => {
    setState(s => ({ ...s, selectedThread: null, focus: 'channel' }));
  }, []);

  const handleSend = useCallback(async (content: string) => {
    if (!state.selectedChannel || !content.trim()) return;
    try {
      const isAgent = !!getAgent(flockDir, identity);
      await createMessage({
        flockDir,
        channel: state.selectedChannel,
        sender: { name: identity, type: isAgent ? 'agent' : 'human' },
        content,
        threadRoot: state.selectedThread?.id ?? null,
      });
    } catch (err) {
      setState(s => ({ ...s, notification: String(err) }));
    }
  }, [state.selectedChannel, state.selectedThread, flockDir, identity]);

  const handleCreateChannel = useCallback(async (name: string, desc: string) => {
    try {
      await createChannel(flockDir, name, desc);
      setState(s => ({
        ...s,
        channels: listChannels(flockDir),
        selectedChannel: name,
        showCreateChannel: false,
        focus: 'channel',
        notification: `Created #${name}`,
      }));
    } catch (err) {
      setState(s => ({ ...s, notification: String(err) }));
    }
  }, [flockDir]);

  const handleCreateAgent = useCallback(async (name: string, prompt: string) => {
    try {
      await createAgent(flockDir, name, { prompt });
      setState(s => ({
        ...s,
        agents: listAgents(flockDir),
        showCreateAgent: false,
        notification: `Created agent ${name}`,
      }));
    } catch (err) {
      setState(s => ({ ...s, notification: String(err) }));
    }
  }, [flockDir]);

  // Layout sizing
  const sidebarWidth = 22;
  const hasThread = !!state.selectedThread;
  const contentWidth = termWidth - sidebarWidth;
  const channelPaneWidth = hasThread ? Math.floor(contentWidth * 0.5) : contentWidth;
  const threadPaneWidth = hasThread ? contentWidth - channelPaneWidth : 0;
  const inputTarget = state.selectedThread
    ? `↳ thread`
    : state.selectedChannel
    ? `#${state.selectedChannel}`
    : null;

  return (
    <Box flexDirection="column" width={termWidth} height={termHeight}>
      {/* Main area */}
      <Box flexDirection="row" flexGrow={1} overflow="hidden">
        {/* Sidebar */}
        <Box
          width={sidebarWidth}
          borderStyle="single"
          borderColor={state.focus === 'sidebar' ? 'cyan' : 'gray'}
          flexDirection="column"
          overflow="hidden"
        >
          <Sidebar
            flockDir={flockDir}
            channels={state.channels}
            agents={state.agents}
            selectedChannel={state.selectedChannel}
            focused={state.focus === 'sidebar'}
            onSelectChannel={selectChannel}
          />
        </Box>

        {/* Channel pane */}
        <Box
          width={channelPaneWidth}
          borderStyle="single"
          borderColor={state.focus === 'channel' ? 'cyan' : 'gray'}
          flexDirection="column"
          overflow="hidden"
        >
          <ChannelPane
            flockDir={flockDir}
            channel={state.selectedChannel}
            selectedThread={state.selectedThread}
            focused={state.focus === 'channel'}
            onOpenThread={openThread}
            height={termHeight - 5}
          />
        </Box>

        {/* Thread pane */}
        {hasThread && state.selectedThread && (
          <Box
            width={threadPaneWidth}
            borderStyle="single"
            borderColor={state.focus === 'thread' ? 'cyan' : 'gray'}
            flexDirection="column"
            overflow="hidden"
          >
            <ThreadPane
              flockDir={flockDir}
              channel={state.selectedChannel!}
              rootMessage={state.selectedThread}
              focused={state.focus === 'thread'}
              onClose={closeThread}
              height={termHeight - 5}
            />
          </Box>
        )}
      </Box>

      {/* Input area */}
      <Box
        borderStyle="single"
        borderColor={state.focus === 'input' ? 'cyan' : 'gray'}
        paddingX={1}
      >
        <InputBar
          target={inputTarget}
          agents={state.agents}
          focused={state.focus === 'input'}
          onSend={handleSend}
          onFocus={() => setState(s => ({ ...s, focus: 'input' }))}
        />
      </Box>

      {/* Status bar */}
      <Box paddingX={1}>
        {state.notification ? (
          <Text color="yellow">{state.notification}</Text>
        ) : (
          <Text>
            <Text color="cyan">{identity}</Text>
            <Text dimColor>  [i]input  [c]channel  [a]agent  [Tab]focus  [Esc]back  [q]quit</Text>
          </Text>
        )}
      </Box>

      {/* Modals */}
      {state.showCreateChannel && (
        <CreateChannelModal
          onSubmit={handleCreateChannel}
          onCancel={() => setState(s => ({ ...s, showCreateChannel: false }))}
        />
      )}
      {state.showCreateAgent && (
        <CreateAgentModal
          onSubmit={handleCreateAgent}
          onCancel={() => setState(s => ({ ...s, showCreateAgent: false }))}
        />
      )}
    </Box>
  );
}
