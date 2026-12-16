import { Atom } from 'lucide-react';
import i18next from 'i18next';
import { lazy } from 'react';
import type { Plugin } from '../api';

// BAK import: a scheme of the LHCreator editor (mc.sinair.net) becomes a schematic of the collider (see convert.ts).

const plugin: Plugin = {
  id: 'lhc',
  get name() {
    return i18next.t('lhc.name');
  },
  icon: <Atom />,
  // The window loads when it is first opened: the plugin's code (and data) stays out of the first load of the app.
  Window: lazy(() => import('./ui/LhcWindow').then((m) => ({ default: m.LhcWindow }))),
  windowOptions: { width: 460 },
};

export default plugin;
