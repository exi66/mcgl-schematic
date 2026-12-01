import { Atom } from 'lucide-react';
import i18next from 'i18next';
import type { Plugin } from '../api';
import { LhcWindow } from './LhcWindow';

// BAK import: a scheme of the LHCreator editor (mc.sinair.net) becomes a schematic of the collider (see convert.ts).

export const lhc: Plugin = {
  id: 'lhc',
  get name() {
    return i18next.t('lhc.name');
  },
  icon: <Atom />,
  Window: LhcWindow,
  windowOptions: { width: 460 },
};
