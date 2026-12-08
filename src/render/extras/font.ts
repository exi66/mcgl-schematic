// The client's font: its characters (font.txt, in the order of the glyphs of fonts/default.png, 16 × 16 of them) and the
// width of every glyph, measured on the picture as the client's font renderer does.

export interface Font {
  chars: string;
  widths: number[];
}

export function fontOf(text: string, picture: { width: number; height: number; data: Uint8ClampedArray }): Font {
  const chars = text
    .split(/\r?\n/)
    .filter((line) => !line.startsWith('#'))
    .join('');
  const cell = picture.width / 16;
  const widths = Array.from({ length: 256 }, (_, glyph) => {
    // The space has no pixels: the client gives it its own width.
    if (glyph === 32) return 3;
    const x0 = (glyph % 16) * cell;
    const y0 = Math.floor(glyph / 16) * cell;
    for (let x = cell - 1; x >= 0; x--)
      for (let y = 0; y < cell; y++) if (picture.data[((y0 + y) * picture.width + x0 + x) * 4 + 3] > 0) return x + 1;
    return 0;
  });
  return { chars, widths };
}
