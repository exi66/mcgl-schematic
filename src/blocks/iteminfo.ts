// Names and descriptions of blocks and items from the game's item info file, public/assets/media/ahiteminf.ini: the
// client's file as it is, a line "id|meta|name|description" each. It is read at start (game-data.ts).

let info = new Map<string, [string, string]>();

export function setItemInfo(text: string): void {
  info = new Map();
  for (const line of text.split(/\r?\n/)) {
    const [id, meta, name, ...rest] = line.replace(/^﻿/, '').split('|');
    if (name === undefined || !/^\d+$/.test(id) || !/^\d+$/.test(meta)) continue;
    info.set(`${Number(id)}:${Number(meta)}`, [name.trim(), rest.join('|').trim()]);
  }
}

/** [name, description] for id:meta, falling back to meta 0. */
export function itemInfo(id: number, meta: number): [string, string] | undefined {
  return info.get(`${id}:${meta}`) ?? info.get(`${id}:0`);
}

/** True if the game lists id:meta as an item of its own (e.g. 42:6 titanium), not just a state of the block. */
export function hasOwnItem(id: number, meta: number): boolean {
  return meta !== 0 && info.has(`${id}:${meta}`);
}

/** Every item of the game's list as [id, meta, name], in the order of the list. */
export function itemList(): [number, number, string][] {
  return [...info].map(([key, [name]]) => {
    const [id, meta] = key.split(':').map(Number);
    return [id, meta, name];
  });
}
