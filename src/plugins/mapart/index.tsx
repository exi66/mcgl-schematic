import { Image as MapIcon } from 'lucide-react';
import i18next from 'i18next';
import { lazy } from 'react';
import type { Plugin } from '../api';

// Mapart: a picture becomes a map made of blocks. The preview is the map as the minimap of the game would show it
// (block colours, shaded by the height of the neighbour column), and a schematic of it can be made.

const plugin: Plugin = {
  id: 'mapart',
  get name() {
    return i18next.t('mapart.name');
  },
  icon: <MapIcon />,
  // The window loads when it is first opened: the plugin's code (and data) stays out of the first load of the app.
  Window: lazy(() => import('./ui/MapartWindow').then((m) => ({ default: m.MapartWindow }))),
  windowOptions: { width: 860 },
};

export default plugin;
