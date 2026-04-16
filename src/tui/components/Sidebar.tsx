import React, { useState } from 'react';
import { Box, Text, useInput } from 'ink';

interface SidebarProps {
  channels: string[];
  agents: string[];
  selectedChannel: string | null;
  focused: boolean;
  onSelectChannel: (ch: string) => void;
}

export default function Sidebar({
  channels,
  agents,
  selectedChannel,
  focused,
  onSelectChannel,
}: SidebarProps): React.ReactElement {
  const items: Array<{ type: 'header' | 'channel' | 'agent'; label: string }> = [
    { type: 'header', label: 'Channels' },
    ...channels.map(ch => ({ type: 'channel' as const, label: ch })),
    { type: 'header', label: 'Agents' },
    ...agents.map(ag => ({ type: 'agent' as const, label: ag })),
  ];

  // Navigation index only over selectable items
  const selectableIndices = items
    .map((item, i) => (item.type !== 'header' ? i : -1))
    .filter(i => i >= 0);

  const selectedChannelIdx = items.findIndex(
    item => item.type === 'channel' && item.label === selectedChannel
  );
  const [cursorIdx, setCursorIdx] = useState(
    selectedChannelIdx >= 0 ? selectableIndices.indexOf(selectedChannelIdx) : 0
  );

  useInput((_, key) => {
    if (!focused) return;

    if (key.upArrow) {
      setCursorIdx(i => Math.max(0, i - 1));
    } else if (key.downArrow) {
      setCursorIdx(i => Math.min(selectableIndices.length - 1, i + 1));
    } else if (key.return) {
      const itemIdx = selectableIndices[cursorIdx];
      const item = items[itemIdx];
      if (item?.type === 'channel') {
        onSelectChannel(item.label);
      }
    }
  });

  const cursorItemIdx = selectableIndices[cursorIdx];

  return (
    <Box flexDirection="column" paddingX={1}>
      <Box marginBottom={0}>
        <Text bold color="cyan"> FLOCK</Text>
      </Box>
      {items.map((item, i) => {
        if (item.type === 'header') {
          return (
            <Box key={`h-${item.label}`} marginTop={1}>
              <Text bold dimColor>{item.label.toUpperCase()}</Text>
            </Box>
          );
        }

        const isSelected = item.type === 'channel' && item.label === selectedChannel;
        const isCursor = focused && i === cursorItemIdx;
        const prefix = item.type === 'channel' ? '#' : '@';

        return (
          <Box key={`${item.type}-${item.label}`}>
            <Text
              color={isSelected ? 'cyan' : isCursor ? 'white' : undefined}
              bold={isSelected}
              inverse={isCursor && !isSelected}
            >
              {isCursor ? '▶ ' : '  '}{prefix}{item.label}
            </Text>
          </Box>
        );
      })}
    </Box>
  );
}
