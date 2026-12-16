import { Orbit } from 'lucide-react';
import i18next from 'i18next';
import { lazy } from 'react';
import type { Plugin } from '../api';

// BAK particles: the rings of a terminal and the player of a source in the block card; a service computes the flight.
// The plugin's window describes it and holds the agreement that switches it on (consent.ts).

// loaded when a block card or the window is first shown: not part of the first load of the app
const BakCard = lazy(() => import('./ui/BakCard').then((m) => ({ default: m.BakCard })));

const plugin: Plugin = {
  id: 'simulated',
  get name() {
    return i18next.t('simulated.name');
  },
  icon: <Orbit />,
  Window: lazy(() => import('./ui/BakWindow').then((m) => ({ default: m.BakWindow }))),
  windowOptions: { width: 380 },
  slots: { blockInfo: BakCard },
};

export default plugin;
