// The picture the user loads: read into a bitmap and scaled to the size of the map.

export interface Picture {
  bitmap: ImageBitmap;
  /** File name without the extension. */
  name: string;
  /** An object URL of the file, for the thumbnail (see `releasePicture`). */
  url: string;
}

/** The largest side of a map, in blocks. */
export const MAX_MAP_SIDE = 1024;

export async function loadPicture(file: Blob & { name?: string }): Promise<Picture> {
  const bitmap = await createImageBitmap(file);
  const name = (file.name ?? 'mapart').replace(/\.[^.]+$/, '') || 'mapart';
  return { bitmap, name, url: URL.createObjectURL(file) };
}

/** Frees what a picture holds. */
export function releasePicture(p: Picture): void {
  p.bitmap.close();
  URL.revokeObjectURL(p.url);
}

/** The size of the map for a picture: the size of the picture (a very large one is scaled down to `MAX_MAP_SIDE`). */
export function defaultSize(bitmap: { width: number; height: number }): { width: number; height: number } {
  const k = Math.min(1, MAX_MAP_SIDE / Math.max(bitmap.width, bitmap.height));
  return { width: Math.max(1, Math.round(bitmap.width * k)), height: Math.max(1, Math.round(bitmap.height * k)) };
}

/**
 * The picture scaled to `width` × `height` pixels (RGBA). Making it smaller is done in halving steps, so that
 * fine detail is averaged and not skipped; making it larger keeps the pixels sharp.
 */
export function resample(bitmap: ImageBitmap, width: number, height: number): Uint8ClampedArray {
  let source: CanvasImageSource = bitmap;
  let w = bitmap.width;
  let h = bitmap.height;
  const upscale = width >= w && height >= h;
  while (!upscale && (w / 2 >= width || h / 2 >= height)) {
    const nw = Math.max(width, Math.ceil(w / 2));
    const nh = Math.max(height, Math.ceil(h / 2));
    const step = document.createElement('canvas');
    step.width = nw;
    step.height = nh;
    const sctx = step.getContext('2d')!;
    sctx.imageSmoothingQuality = 'high';
    sctx.drawImage(source, 0, 0, nw, nh);
    source = step;
    w = nw;
    h = nh;
  }
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d', { willReadFrequently: true })!;
  ctx.imageSmoothingEnabled = !upscale;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(source, 0, 0, width, height);
  return ctx.getImageData(0, 0, width, height).data;
}
