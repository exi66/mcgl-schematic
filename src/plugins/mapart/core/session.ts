import { createSession } from '../../sdk';
import type { Picture } from './picture';

// What the Mapart window keeps while it is closed: the picture and the size of the map. The window is gone when it is
// closed, so this lives outside it (until the page is reloaded; the settings are saved in localStorage separately).

export interface MapartSession {
  picture: Picture | null;
  /** Size of the map in blocks. */
  size: { width: number; height: number };
  /** Changing one side changes the other (the chain between the fields). */
  keepAspect: boolean;
}

const session = createSession<MapartSession>({ picture: null, size: { width: 1, height: 1 }, keepAspect: true });

export const getSession = session.get;
export const setSession = session.set;
export const useSession = session.use;
