import { useMemo } from 'react';
import { z } from 'zod';
import type { DisplayState } from '../render/viewer';
import { useStored } from '@/hooks/use-stored';

/** Saved viewer background: a #rrggbb colour, or null for the theme's own. */
const BACKGROUND = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i)
  .nullable();

/** The display settings of the viewer (saved in the browser), and what the display menu changes at once. */
export function useDisplaySettings(dark: boolean) {
  const [grid, setGrid] = useStored('grid', true, { schema: z.boolean() });
  const [ortho, setOrtho] = useStored('ortho', false, { schema: z.boolean() });
  const [background, setBackground] = useStored<string | null>('background', null, { schema: BACKGROUND });
  const [animate, setAnimate] = useStored('animate', true, { schema: z.boolean() });
  const [labels, setLabels] = useStored('labels', true, { schema: z.boolean() });
  const [showFps, setShowFps] = useStored('fps', false, { schema: z.boolean() });
  const [hoverTips, setHoverTips] = useStored('hover-tips', false, { schema: z.boolean() });
  const display: DisplayState = useMemo(
    () => ({ grid, ortho, background, dark, animate, labels }),
    [grid, ortho, background, dark, animate, labels],
  );
  /** The display menu gives the whole state; the theme is not saved here. */
  const applyDisplay = (d: DisplayState) => {
    setGrid(d.grid);
    setOrtho(d.ortho);
    setBackground(d.background);
    setAnimate(d.animate);
    setLabels(d.labels);
  };
  return {
    display,
    applyDisplay,
    showFps,
    setShowFps,
    hoverTips,
    setHoverTips,
    toggleOrtho: () => setOrtho((o) => !o),
    toggleGrid: () => setGrid((g) => !g),
  };
}
