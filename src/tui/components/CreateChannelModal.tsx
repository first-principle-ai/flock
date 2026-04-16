import React, { useState } from 'react';
import { Box, Text, useInput } from 'ink';

interface CreateChannelModalProps {
  onSubmit: (name: string, desc: string) => Promise<void>;
  onCancel: () => void;
}

type Field = 'name' | 'desc';

export default function CreateChannelModal({
  onSubmit,
  onCancel,
}: CreateChannelModalProps): React.ReactElement {
  const [name, setName] = useState('');
  const [desc, setDesc] = useState('');
  const [field, setField] = useState<Field>('name');
  const [error, setError] = useState('');

  useInput((input, key) => {
    if (key.escape) {
      onCancel();
      return;
    }

    if (key.tab || (key.return && field === 'name')) {
      if (field === 'name') {
        setField('desc');
      } else {
        setField('name');
      }
      return;
    }

    if (key.return && field === 'desc') {
      const trimmed = name.trim();
      if (!trimmed) {
        setError('Name is required');
        return;
      }
      if (!/^[a-z0-9-]+$/.test(trimmed)) {
        setError('Name must be lowercase letters, numbers, hyphens only');
        return;
      }
      onSubmit(trimmed, desc.trim()).catch(err => setError(String(err)));
      return;
    }

    if (key.backspace || key.delete) {
      if (field === 'name') setName(s => s.slice(0, -1));
      else setDesc(s => s.slice(0, -1));
      setError('');
      return;
    }

    if (input && !key.ctrl && !key.meta) {
      if (field === 'name') setName(s => s + input);
      else setDesc(s => s + input);
      setError('');
    }
  });

  return (
    <Box
      position="absolute"
      flexDirection="column"
      borderStyle="double"
      borderColor="cyan"
      paddingX={2}
      paddingY={1}
      width={50}
    >
      <Text bold color="cyan">Create Channel</Text>
      <Box marginTop={1} flexDirection="column">
        <Box>
          <Text color={field === 'name' ? 'white' : 'gray'}>Name:  </Text>
          <Text color={field === 'name' ? 'cyan' : 'white'}>
            {name}{field === 'name' ? '█' : ''}
          </Text>
        </Box>
        <Box>
          <Text color={field === 'desc' ? 'white' : 'gray'}>Desc:  </Text>
          <Text color={field === 'desc' ? 'cyan' : 'white'}>
            {desc}{field === 'desc' ? '█' : ''}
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
