import React from 'react';
import { Box, Text } from 'ink';
import type { Message } from '../../types.js';

interface MessageRowProps {
  message: Message;
  replyCount?: number;
  isSelected?: boolean;
  isCursor?: boolean;
  isThread?: boolean;
}

export default function MessageRow({
  message,
  replyCount = 0,
  isSelected = false,
  isCursor = false,
  isThread = false,
}: MessageRowProps): React.ReactElement {
  const d = new Date(message.timestamp);
  const hh = String(d.getHours()).padStart(2, '0');
  const mm = String(d.getMinutes()).padStart(2, '0');
  const time = `${hh}:${mm}`;

  const senderColor = message.sender.type === 'agent' ? 'green' : 'cyan';
  const indent = isThread ? '  ' : '';

  return (
    <Box flexDirection="column">
      <Box>
        <Text inverse={isCursor}>
          <Text dimColor>{indent}{time} </Text>
          <Text color={senderColor} bold={!isThread}>{message.sender.name}</Text>
          <Text>{': '}</Text>
          <Text color={isSelected ? 'cyan' : undefined}>{message.content}</Text>
        </Text>
      </Box>
      {replyCount > 0 && (
        <Box>
          <Text dimColor>
            {'       '}↳ {replyCount} {replyCount === 1 ? 'reply' : 'replies'} — press Enter to view
          </Text>
        </Box>
      )}
    </Box>
  );
}
