import React from 'react';
import { Box, Text } from 'ink';

interface AutoCompleteProps {
  suggestions: string[];
  selectedIndex: number;
}

export default function AutoComplete({
  suggestions,
  selectedIndex,
}: AutoCompleteProps): React.ReactElement {
  return (
    <Box
      flexDirection="column"
      borderStyle="round"
      borderColor="cyan"
      paddingX={1}
    >
      <Text dimColor>@ agents  [Tab] cycle  [Enter] insert  [Esc] dismiss</Text>
      {suggestions.map((s, i) => (
        <Text key={s} inverse={i === selectedIndex} color={i === selectedIndex ? 'cyan' : undefined}>
          {i === selectedIndex ? '▶ ' : '  '}@{s}
        </Text>
      ))}
    </Box>
  );
}
