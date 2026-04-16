import React, { useState } from 'react';
import { Box, Text, useInput } from 'ink';
import { useMessages } from '../hooks/useMessages.js';
import MessageRow from './Message.js';
import type { Message } from '../../types.js';

interface ThreadPaneProps {
  flockDir: string;
  channel: string;
  rootMessage: Message;
  focused: boolean;
  onClose: () => void;
  height: number;
}

export default function ThreadPane({
  flockDir,
  channel,
  rootMessage,
  focused,
  onClose,
  height,
}: ThreadPaneProps): React.ReactElement {
  const replies = useMessages(flockDir, channel, rootMessage.id, 500);
  const [cursorIdx, setCursorIdx] = useState(0);

  useInput((_, key) => {
    if (!focused) return;

    if (key.escape) {
      onClose();
      return;
    }
    if (key.upArrow) {
      setCursorIdx(i => Math.max(0, i - 1));
    } else if (key.downArrow) {
      setCursorIdx(i => Math.min(replies.length - 1, i + 1));
    }
  });

  const visibleRows = Math.max(1, height - 4);
  const windowStart = Math.max(0, cursorIdx - visibleRows + 3);
  const visible = replies.slice(windowStart, windowStart + visibleRows);

  return (
    <Box flexDirection="column" paddingX={1} overflow="hidden">
      <Box marginBottom={0}>
        <Text bold color="yellow">Thread</Text>
        <Text dimColor>  [Esc] close</Text>
      </Box>

      {/* Root message */}
      <Box borderStyle="round" borderColor="gray" marginBottom={0} paddingX={1}>
        <MessageRow message={rootMessage} />
      </Box>

      {/* Replies */}
      <Box flexDirection="column" overflow="hidden">
        {visible.length === 0 ? (
          <Text dimColor>No replies yet. Focus input and send a reply.</Text>
        ) : (
          visible.map((msg, relIdx) => {
            const absIdx = windowStart + relIdx;
            const isCursor = focused && absIdx === cursorIdx;
            return (
              <MessageRow
                key={msg.id}
                message={msg}
                isCursor={isCursor}
                isThread
              />
            );
          })
        )}
      </Box>
    </Box>
  );
}
