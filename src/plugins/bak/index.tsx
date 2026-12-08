import { Orbit } from 'lucide-react';
import i18next from 'i18next';
import { lazy } from 'react';
import type { Plugin } from '../api';
import { registerPluginMessages } from '../sdk';
import { BakCard } from './ui/BakCard';
import messagesRu from './messages.ru.json';

// BAK particles: the rings of a terminal and the player of a source in the block card; a service computes the flight.
// The plugin's window describes it and holds the agreement that switches it on (consent.ts).

registerPluginMessages('bak', { ru: messagesRu });

export const bak: Plugin = {
  id: 'bak',
  get name() {
    return i18next.t('bak.name');
  },
  icon: <Orbit />,
  Window: lazy(() => import('./ui/BakWindow').then((m) => ({ default: m.BakWindow }))),
  windowOptions: { width: 380 },
  slots: { blockInfo: BakCard },
};
