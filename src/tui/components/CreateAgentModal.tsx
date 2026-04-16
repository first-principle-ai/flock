import React, { useState } from 'react';
import { Box, Text, useInput } from 'ink';

interface CreateAgentModalProps {
  onSubmit: (name: string, prompt: string) => Promise<void>;
  onCancel: () => void;
}

type Field = 'name' | 'prompt';

export default function CreateAgentModal({
  onSubmit,
  onCancel,
}: CreateAgentModalProps): React.ReactElement {
  const [name, setName] = useState('');
  const [prompt, setPrompt] = useState('');
  const [field, setField] = useState<Field>('name');
  const [error, setError] = useState('');

  useInput((input, key) => {
    if (key.escape) {
      onCancel();
      return;
    }

    if (key.tab) {
      setField(f => (f === 'name' ? 'prompt' : 'name'));
      return;
    }

    if (key.return && field === 'name') {
      setField('prompt');
      return;
    }

    if (key.return && field === 'prompt') {
      const trimmedName = name.trim();
      const trimmedPrompt = prompt.trim();
      if (!trimmedName) {
        setError('Name is required');
        return;
      }
      if (!/^[\w-]+$/.test(trimmedName)) {
        setError('Name must be word chars / hyphens only');
        return;
      }
      if (!trimmedPrompt) {
        setError('System prompt is required');
        return;
      }
      onSubmit(trimmedName, trimmedPrompt).catch(err => setError(String(err)));
      return;
    }

    if (key.backspace || key.delete) {
      if (field === 'name') setName(s => s.slice(0, -1));
      else setPrompt(s => s.slice(0, -1));
      setError('');
      return;
    }

    if (input && !key.ctrl && !key.meta) {
      if (field === 'name') setName(s => s + input);
      else setPrompt(s => s + input);
      setError('');
    }
  });

  return (
    <Box
      position="absolute"
      flexDirection="column"
      borderStyle="double"
      borderColor="green"
      paddingX={2}
      paddingY={1}
      width={60}
    >
      <Text bold color="green">Create Agent</Text>
      <Box marginTop={1} flexDirection="column">
        <Box>
          <Text color={field === 'name' ? 'white' : 'gray'}>Name:    </Text>
          <Text color={field === 'name' ? 'cyan' : 'white'}>
            {name}{field === 'name' ? '█' : ''}
          </Text>
        </Box>
        <Box marginTop={1}>
          <Text color={field === 'prompt' ? 'white' : 'gray'}>Prompt:  </Text>
          <Text color={field === 'prompt' ? 'cyan' : 'white'} wrap="wrap">
            {prompt}{field === 'prompt' ? '█' : ''}
          </Text>
        </Box>
      </Box>
      {error && <Text color="red">{error}</Text>}
      <Box marginTop={1}>
        <Text dimColor>[Tab] next field  [Enter] submit  [Esc] cancel</Text>
      </Box>
    </Box>
  );
}
