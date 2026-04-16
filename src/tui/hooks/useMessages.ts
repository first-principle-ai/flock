import { useState, useEffect } from 'react';
import { readMessages } from '../../core/messages.js';
import type { Message } from '../../types.js';

/**
 * Poll for messages in a channel (or thread) at a 1-second interval.
 *
 * @param flockDir  Path to .flock directory
 * @param channel   Channel name (null → returns [])
 * @param threadRoot  If set, return only replies to this root; if null return root messages; if undefined return all
 * @param limit     Max messages to return
 */
export function useMessages(
  flockDir: string,
  channel: string | null,
  threadRoot: string | null | undefined,
  limit = 200
): Message[] {
  const [messages, setMessages] = useState<Message[]>([]);

  useEffect(() => {
    if (!channel) {
      setMessages([]);
      return;
    }

    const fetch = () => {
      try {
        // threadRoot === undefined → all messages; null → root only; string → thread
        const msgs = threadRoot === undefined
          ? readMessages({ flockDir, channel, limit })
          : readMessages({ flockDir, channel, limit, threadRoot });
        setMessages(msgs);
      } catch {
        // workspace might not be ready
      }
    };

    fetch();
    const timer = setInterval(fetch, 1000);
    return () => clearInterval(timer);
  }, [flockDir, channel, threadRoot, limit]);

  return messages;
}
