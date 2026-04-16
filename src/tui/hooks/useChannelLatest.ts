import { useState, useEffect } from 'react';
import fs from 'node:fs';
import path from 'node:path';
import { channelDir } from '../../core/workspace.js';

/**
 * Returns the most recent message ULID in a channel by scanning filenames.
 * Polls every 1 second.
 */
export function useLatestMessageId(
  flockDir: string,
  channel: string | null
): string | null {
  const [latest, setLatest] = useState<string | null>(null);

  useEffect(() => {
    if (!channel) { setLatest(null); return; }

    const fetch = () => {
      try {
        const dir = channelDir(flockDir, channel);
        if (!fs.existsSync(dir)) return;
        const files = fs.readdirSync(dir)
          .filter(f => f.endsWith('.json') && f !== 'meta.json')
          .sort();
        const last = files[files.length - 1];
        setLatest(last ? path.basename(last, '.json') : null);
      } catch { /* ignore */ }
    };

    fetch();
    const t = setInterval(fetch, 1000);
    return () => clearInterval(t);
  }, [flockDir, channel]);

  return latest;
}

/**
 * Returns a map of channel → latest ULID for all channels, polled every 2s.
 */
export function useChannelLatestIds(
  flockDir: string,
  channels: string[]
): Record<string, string> {
  const [latestIds, setLatestIds] = useState<Record<string, string>>({});

  useEffect(() => {
    const fetch = () => {
      const result: Record<string, string> = {};
      for (const ch of channels) {
        try {
          const dir = channelDir(flockDir, ch);
          if (!fs.existsSync(dir)) continue;
          const files = fs.readdirSync(dir)
            .filter(f => f.endsWith('.json') && f !== 'meta.json')
            .sort();
          const last = files[files.length - 1];
          if (last) result[ch] = path.basename(last, '.json');
        } catch { /* ignore */ }
      }
      setLatestIds(result);
    };

    fetch();
    const t = setInterval(fetch, 2000);
    return () => clearInterval(t);
  }, [flockDir, channels.join(',')]);

  return latestIds;
}
