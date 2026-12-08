// The client's item info for what runs outside the browser (scripts and tests): read from public/ when imported.
import { readFileSync } from 'node:fs';
import { ITEM_INFO_FILE } from '../src/blocks/game-data';
import { setItemInfo } from '../src/blocks/iteminfo';

setItemInfo(readFileSync(new URL(`../public/assets/${ITEM_INFO_FILE}`, import.meta.url), 'utf8'));
