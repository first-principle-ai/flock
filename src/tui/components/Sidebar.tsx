import React, { useState, useEffect } from 'react';
import { Box, Text, useInput } from 'ink';
import { useChannelLatestIds } from '../hooks/useChannelLatest.js';
import { getLastRead } from '../../core/state.js';
import { resolveIdentity } from '../../core/identity.js';

interface SidebarProps {
  flockDir: string;
  channels: string[];
  agents: string[];
  selectedChannel: string | null;
  focused: boolean;
  onSelectChannel: (ch: string) => void;
}

export default function Sidebar({
  flockDir,
  channels,
  agents,
  selectedChannel,
  focused,
  onSelectChannel,
}: SidebarProps): React.ReactElement {
  const identity = resolveIdentity();
  const latestIds = useChannelLatestIds(flockDir, channels);

  // Track unread channels (latest id > cursor)
  const [cursors, setCursors] = useState<Record<string, string>>({});
  useEffect(() => {
    const refresh = () => setCursors(getLastRead(flockDir, identity));
    refresh();
    const t = setInterval(refresh, 2000);
    return () => clearInterval(t);
  }, [flockDir, identity]);

  const hasUnread = (ch: string): boolean => {
    const latest = latestIds[ch];
    const cursor = cursors[ch];
    if (!latest) return false;
    if (!cursor) return true;
    return latest > cursor;
  };

  const items: Array<{ type: 'header' | 'channel' | 'agent'; label: string }> = [
    { type: 'header', label: 'Channels' },
    ...channels.map(ch => ({ type: 'channel' as const, label: ch })),
    { type: 'header', label: 'Agents' },
    ...agents.map(ag => ({ type: 'agent' as const, label: ag })),
  ];

  const selectableIndices = items
    .map((item, i) => (item.type !== 'header' ? i : -1))
    .filter(i => i >= 0);

  const selectedChannelItemIdx = items.findIndex(
    item => item.type === 'channel' && item.label === selectedChannel
  );
  const [cursorIdx, setCursorIdx] = useState(
    selectedChannelItemIdx >= 0
      ? selectableIndices.indexOf(selectedChannelItemIdx)
      : 0
  );

  // Reset cursor when channel list changes
  useEffect(() => {
    const newIdx = items.findIndex(
      item => item.type === 'channel' && item.label === selectedChannel
    );
    if (newIdx >= 0) {
      const pos = selectableIndices.indexOf(newIdx);
      if (pos >= 0) setCursorIdx(pos);
    }
  }, [channels.join(',')]);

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
        const unread = item.type === 'channel' && hasUnread(item.label);
        const prefix = item.type === 'channel' ? '#' : '@';

        return (
          <Box key={`${item.type}-${item.label}`}>
            <Text
              color={isSelected ? 'cyan' : isCursor ? 'white' : unread ? 'yellow' : undefined}
              bold={isSelected || unread}
              inverse={isCursor && !isSelected}
            >
              {isCursor ? '▶ ' : '  '}{prefix}{item.label}{unread && !isSelected ? ' ●' : ''}
            </Text>
          </Box>
        );
      })}
    </Box>
  );
}
