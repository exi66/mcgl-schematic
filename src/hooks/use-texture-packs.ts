import { useCallback, useEffect, useState } from 'react';
import { z } from 'zod';
import { useStored } from '@/hooks/use-stored';
import {
  BUILTIN_HD_PACK,
  deleteTexturePack,
  getTexturePackUrl,
  listTexturePacks,
  packName,
  saveTexturePack,
  type TexturePackMeta,
} from '@/lib/texturepacks';

/**
 * The texture packs of the user (IndexedDB) and the one in use (saved in settings). `terrainUrl` is the atlas to
 * draw with: undefined until the saved pack is found (so the viewer does not load the built-in atlas first), null for
 * the built-in one. `onError` gets the message of a pack that could not be saved.
 */
export function useTexturePacks(onError: (message: string | null) => void) {
  const [activePackId, setActivePackId] = useStored<string | null>('texturepack', null, {
    schema: z.string().nullable(),
  });
  const [packs, setPacks] = useState<TexturePackMeta[]>([]);
  const [terrainUrl, setTerrainUrl] = useState<string | null | undefined>(activePackId ? undefined : null);

  useEffect(() => {
    let cancelled = false;
    void listTexturePacks().then((list) => {
      if (!cancelled) setPacks(list);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;
    const load =
      activePackId === BUILTIN_HD_PACK.id
        ? Promise.resolve(BUILTIN_HD_PACK.url)
        : activePackId
          ? getTexturePackUrl(activePackId)
          : Promise.resolve(null);
    void load.then((url) => {
      if (cancelled) return;
      if (activePackId && !url) {
        setActivePackId(null);
        setTerrainUrl(null);
      } else {
        setTerrainUrl(url);
      }
    });
    return () => {
      cancelled = true;
    };
  }, [activePackId, setActivePackId]);

  const upload = useCallback(
    async (file: File) => {
      onError(null);
      // The same file again: just select the pack we already have.
      const same = packs.find((p) => p.name === packName(file) && p.sizeBytes === file.size);
      if (same) {
        setActivePackId(same.id);
        return;
      }
      try {
        const meta = await saveTexturePack(file);
        setPacks((prev) => [...prev, meta]);
        setActivePackId(meta.id);
      } catch (e) {
        onError((e as Error).message);
      }
    },
    [packs, setActivePackId, onError],
  );

  const remove = useCallback(
    async (id: string) => {
      await deleteTexturePack(id);
      setPacks((prev) => prev.filter((p) => p.id !== id));
      if (activePackId === id) setActivePackId(null);
    },
    [activePackId, setActivePackId],
  );

  return { packs, activePackId, select: setActivePackId, terrainUrl, upload, remove };
}
