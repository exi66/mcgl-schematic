// The user's agreement to send schematics to the service: until it is given the plugin shows nothing in the block
// card and sends nothing. Saved (localStorage); a session so the window and the card see the same value at once.

import { z } from 'zod';
import { readStored, writeStored } from '@/lib/storage';
import { createSession } from '../../sdk';
import * as player from './player';

const KEY = 'simulated';
const schema = z.object({ enabled: z.boolean() });

export const consent = createSession({ enabled: readStored(KEY, schema)?.enabled ?? false });

export function setEnabled(enabled: boolean): void {
  // withdrawn: the particle goes too
  if (!enabled) player.stop();
  consent.set({ enabled });
  writeStored(KEY, { enabled });
}
