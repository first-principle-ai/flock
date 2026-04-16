import React, { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { useMessages } from '../hooks/useMessages.js';
import { countReplies } from '../../core/messages.js';
import MessageRow from './Message.js';
import type { Message } from '../../types.js';

interface ChannelPaneProps {
  flockDir: string;
  channel: string | null;
  selectedThread: Message | null;
  focused: boolean;
  onOpenThread: (msg: Message) => void;
  height: number;
}

export default function ChannelPane({
  flockDir,
  channel,
  selectedThread,
  focused,
  onOpenThread,
  height,
}: ChannelPaneProps): React.ReactElement {
  // Show only root messages in the channel pane; replies live in ThreadPane
  const messages = useMessages(flockDir, channel, null, 1000);
  const [cursorIdx, setCursorIdx] = useState(0);

  // Clamp cursor to valid range
  const safeCursor = Math.min(cursorIdx, Math.max(0, messages.length - 1));

  useInput((_, key) => {
    if (!focused) return;

    if (key.upArrow) {
      setCursorIdx(i => Math.max(0, i - 1));
    } else if (key.downArrow) {
      setCursorIdx(i => Math.min(messages.length - 1, i + 1));
    } else if (key.return && messages.length > 0) {
      const msg = messages[safeCursor];
      if (msg) onOpenThread(msg);
    }
  });

  // Visible window
  const visibleRows = Math.max(1, height - 2);
  const windowStart = Math.max(0, safeCursor - visibleRows + 3);
  const visible = messages.slice(windowStart, windowStart + visibleRows);

  if (!channel) {
    return (
      <Box flexDirection="column" padding={1}>
        <Text dimColor>Select a channel from the sidebar</Text>
        <Text dimColor>  [↑↓] navigate  [Enter] select</Text>
      </Box>
    );
  }

  return (
    <Box flexDirection="column" paddingX={1} overflow="hidden">
      <Box marginBottom={0}>
        <Text bold color="cyan">#{channel}</Text>
        <Text dimColor>  {messages.length} messages</Text>
      </Box>
      <Box flexDirection="column" overflow="hidden">
        {visible.length === 0 ? (
          <Text dimColor>No messages yet. Press [i] to write one.</Text>
        ) : (
          visible.map((msg, relIdx) => {
            const absIdx = windowStart + relIdx;
            const replies = countReplies(flockDir, channel, msg.id);
            const isSelected = selectedThread?.id === msg.id;
            const isCursor = focused && absIdx === safeCursor;
            return (
              <MessageRow
                key={msg.id}
                message={msg}
                replyCount={replies}
                isSelected={isSelected}
                isCursor={isCursor}
              />
            );
          })
        )}
      </Box>
    </Box>
  );
}
