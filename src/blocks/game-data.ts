// The file of the game client that the app reads before it shows anything: names are asked for while rendering.
import { setItemInfo } from './iteminfo';

/** Under public/assets/, the client's path. */
export const ITEM_INFO_FILE = 'media/ahiteminf.ini';

/** If it does not come, the pool's own names stay: the viewer works without it. */
export async function loadGameData(base: string): Promise<void> {
  try {
    const r = await fetch(`${base}assets/${ITEM_INFO_FILE}`);
    if (!r.ok) throw new Error(`${r.status}`);
    setItemInfo(await r.text());
  } catch (e) {
    console.warn(ITEM_INFO_FILE, e);
  }
}
