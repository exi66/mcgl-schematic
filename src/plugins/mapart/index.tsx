import { Image as MapIcon } from 'lucide-react';
import i18next from 'i18next';
import type { Plugin } from '../api';
import { MapartWindow } from './MapartWindow';

// Mapart: a picture becomes a map made of blocks. The preview is the map as the minimap of the game would show it
// (block colours, shaded by the height of the neighbour column), and a schematic of it can be made.

export const mapart: Plugin = {
  id: 'mapart',
  get name() {
    return i18next.t('mapart.name');
  },
  icon: <MapIcon />,
  Window: MapartWindow,
  windowOptions: { width: 860 },
};
