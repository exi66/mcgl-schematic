// The skins of player heads. A player's own skin comes from the game's forum (the only thing the viewer asks the game's
// server for); without an id, or when the player has none, the default skin of the race is used.

/** The forum gives skins over HTTPS with CORS for any site; a missing one is an empty answer. */
const SKINS = 'https://forum.minecraft-galaxy.ru/getdata';

export interface Race {
  /** The default skin, under assets/. */
  texture: string;
  /** The suffix of a player's skin of this race: /getdata/<id>/skin<suffix>. */
  suffix: string;
  scale: [number, number, number];
  /** The robot has a skull model of its own, and its shell keeps the holes of the skin. */
  robot?: boolean;
}

// humanoid.png is the default the forum gives a player without a skin; the one in the client's jar is older.
export const RACES: Record<string, Race> = {
  human: { texture: 'mob/races/humanoid.png', suffix: '', scale: [1, 1, 1] },
  ogr: { texture: 'mob/races/humanoid.png', suffix: '', scale: [1, 1, 1] },
  elf: { texture: 'mob/races/humanoid.png', suffix: 'elf', scale: [0.5, 0.5, 0.5] },
  vampire: { texture: 'mob/races/humanoid.png', suffix: 'vamp', scale: [0.75, 1, 0.75] },
  waterman: { texture: 'mob/races/amphibian.png', suffix: 'amf', scale: [1, 1, 1] },
  t800: { texture: 'mob/races/T800.png', suffix: 'robot', scale: [1, 1, 1], robot: true },
};

/**
 * What the client does to a skin it has downloaded, on RGBA pixels of a picture `width` wide (64 or a multiple), in
 * place. The head area and the lower half are made opaque (a cut-out pixel there turns black: the robot's brain cannot
 * be removed by a skin). The place beside the head — the robot's shell, a hat — keeps its holes, but if it has none at
 * all it is taken away whole.
 */
export function clientSkin(pixels: Uint8ClampedArray, width: number): void {
  const scale = width / 64;
  const height = pixels.length / 4 / width;
  const each = (x0: number, y0: number, x1: number, y1: number, fn: (alpha: number) => void) => {
    for (let y = y0 * scale; y < Math.min(y1 * scale, height); y++)
      for (let x = x0 * scale; x < x1 * scale; x++) fn((y * width + x) * 4 + 3);
  };
  // A cut-out pixel has no colour left after the client copies the picture.
  for (let a = 3; a < pixels.length; a += 4) if (pixels[a] === 0) pixels.fill(0, a - 3, a);
  const opaque = (a: number) => (pixels[a] = 255);
  each(0, 0, 32, 16, opaque);
  let holes = false;
  each(32, 0, 64, 32, (a) => (holes ||= pixels[a] < 128));
  if (!holes) each(32, 0, 64, 32, (a) => (pixels[a] = 0));
  each(0, 16, 64, 32, opaque);
}

const HEAD = 'head:';
const SEE_THROUGH = '|alpha';

/** The texture key of a head: the player's skin (when the record names a player) and the default of the race. */
export function headTexture(race: Race, player: number): string {
  const own = player > 0 ? `${SKINS}/${player}/skin${race.suffix}` : '';
  return `${HEAD}${own}|${race.texture}${race.robot ? SEE_THROUGH : ''}`;
}

/** The urls to try for a head's texture key, the player's first; null — not a head. */
export function headSources(texture: string, assets: string): string[] | null {
  if (!texture.startsWith(HEAD)) return null;
  const [own, fallback] = texture.slice(HEAD.length).split('|');
  return [...(own ? [own] : []), `${assets}${fallback}`];
}

/**
 * Whether a head keeps the holes of its skin. The client makes the usual head area of a skin opaque, but not the place
 * beside it, where the robot's shell is.
 */
export const headSeeThrough = (texture: string): boolean => texture.endsWith(SEE_THROUGH);
