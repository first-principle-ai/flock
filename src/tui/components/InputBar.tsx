import React, { useState, useCallback } from 'react';
import { Box, Text, useInput } from 'ink';
import AutoComplete from './AutoComplete.js';

interface InputBarProps {
  target: string | null;
  agents: string[];
  focused: boolean;
  onSend: (content: string) => Promise<void>;
  onFocus: () => void;
}

export default function InputBar({
  target,
  agents,
  focused,
  onSend,
  onFocus,
}: InputBarProps): React.ReactElement {
  const [value, setValue] = useState('');
  const [sending, setSending] = useState(false);

  // @ autocomplete state
  const [atQuery, setAtQuery] = useState<string | null>(null);
  const [acIndex, setAcIndex] = useState(0);

  const suggestions = atQuery !== null
    ? agents.filter(a => a.toLowerCase().startsWith(atQuery.toLowerCase()))
    : [];

  useInput((input, key) => {
    if (!focused) {
      // Any printable character focuses the input
      if (input && !key.ctrl && !key.meta && input.length === 1) {
        onFocus();
      }
      return;
    }

    if (key.return) {
      if (suggestions.length > 0 && atQuery !== null) {
        // Insert autocomplete selection
        insertSuggestion(suggestions[acIndex] ?? suggestions[0]);
        return;
      }
      if (!sending && value.trim()) {
        setSending(true);
        onSend(value.trim()).finally(() => {
          setValue('');
          setAtQuery(null);
          setAcIndex(0);
          setSending(false);
        });
      }
      return;
    }

    if (key.tab) {
      if (suggestions.length > 0) {
        setAcIndex(i => (i + 1) % suggestions.length);
      }
      return;
    }

    if (key.escape) {
      if (atQuery !== null) {
        setAtQuery(null);
        setAcIndex(0);
      }
      return;
    }

    if (key.backspace || key.delete) {
      const next = value.slice(0, -1);
      setValue(next);
      updateAtQuery(next);
      return;
    }

    if (input && !key.ctrl && !key.meta) {
      const next = value + input;
      setValue(next);
      updateAtQuery(next);
    }
  });

  function updateAtQuery(text: string) {
    // Find the last @ in text
    const atPos = text.lastIndexOf('@');
    if (atPos === -1) {
      setAtQuery(null);
      setAcIndex(0);
      return;
    }
    // Everything after @ (no spaces)
    const after = text.slice(atPos + 1);
    if (/\s/.test(after)) {
      setAtQuery(null);
      setAcIndex(0);
      return;
    }
    setAtQuery(after);
    setAcIndex(0);
  }

  function insertSuggestion(agentName: string) {
    const atPos = value.lastIndexOf('@');
    const newValue = value.slice(0, atPos) + '@' + agentName + ' ';
    setValue(newValue);
    setAtQuery(null);
    setAcIndex(0);
  }

  const placeholder = target
    ? `Message ${target}…`
    : 'Select a channel first';

  const displayValue = value || (focused ? '' : '');

  return (
    <Box flexDirection="column">
      {/* Autocomplete popup — shown above input */}
      {focused && suggestions.length > 0 && (
        <AutoComplete
          suggestions={suggestions}
          selectedIndex={acIndex}
        />
      )}

      <Box>
        {target && (
          <Text color={focused ? 'cyan' : 'gray'}>{target} </Text>
        )}
        {value ? (
          <Text color={focused ? 'white' : 'gray'}>{value}</Text>
        ) : (
          <Text dimColor>{placeholder}</Text>
        )}
        {focused && <Text color="cyan">█</Text>}
        {sending && <Text color="yellow"> sending…</Text>}
      </Box>
    </Box>
  );
}
