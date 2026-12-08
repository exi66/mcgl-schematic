import { useCallback, useRef, type RefObject } from 'react';
import { boxGesture, grabGesture, type Gesture } from '../editor/gestures';
import { TOOLS } from '../editor/tools';
import type { EditorController } from '../editor/controller';
import type { Cell } from '../render/overlays';
import type { NavMode, Viewer } from '../render/viewer';
import type { Schematic } from '../schematic/schematic';
import { useRafThrottle } from '@/hooks/use-raf-throttle';
import type { BlockAt } from '../components/ViewportCards';

/** What the pointer handlers read and change: the viewer, the schematic, the editor and the viewport's own state. */
export interface PointerDeps {
  viewerRef: RefObject<Viewer | null>;
  hostRef: RefObject<HTMLDivElement | null>;
  schematic: Schematic | null;
  /** The editor, while it takes the mouse (editor mode on and not exploring); null — a plain viewer. */
  ed: EditorController | null;
  navMode: NavMode;
  measureMode: boolean;
  blockAt(c: Cell): BlockAt;
  /** The cell the paste ghost is at (where a click puts it). */
  pasteCellRef: RefObject<Cell | null>;
  onMeasureDone(): void;
  setHover(h: (BlockAt & { px: number; py: number }) | null): void;
  setMeasure(m: { a: Cell; b: Cell } | null): void;
  setSelected(b: BlockAt | null): void;
}

/**
 * The mouse over the scene: hovering (the block under the cursor, or the cell a block would go to), a click that
 * selects a block or is the tool's, and the gestures that last from press to release (see editor/gestures.ts).
 */
export function useViewportPointer(deps: PointerDeps) {
  const { viewerRef, hostRef, schematic, ed, navMode, measureMode, blockAt, pasteCellRef } = deps;
  /** The press that is going on: where it started, whether it went further than a click, and its gesture. */
  const drag = useRef<{ x: number; y: number; moved: boolean; gesture?: Gesture } | null>(null);

  const hoverAt = useRafThrottle((clientX: number, clientY: number) => {
    const v = viewerRef.current;
    if (!v || !schematic || drag.current) return;
    if (ed && (ed.paste || TOOLS[ed.tool].hover === 'place')) {
      // The cell a block (or the paste) would go to, with a ghost of what would be put there.
      const cell = v.pickPlace(clientX, clientY);
      deps.setHover(null);
      pasteCellRef.current = cell;
      v.setPasteGhost(ed.paste ?? ed.brushClip(), cell ?? undefined);
      v.setHover(null);
      return;
    }
    const hit = v.pick(clientX, clientY);
    if (!hit) {
      deps.setHover(null);
      v.setHover(null);
      return;
    }
    const rect = hostRef.current!.getBoundingClientRect();
    deps.setHover({ ...blockAt(hit), px: clientX - rect.left, py: clientY - rect.top });
    v.setHover(hit);
  });

  /** The gesture follows the pointer, once a frame at most. */
  const gestureMove = useRafThrottle((clientX: number, clientY: number) =>
    drag.current?.gesture?.move(clientX, clientY),
  );

  const onPointerDown = (e: React.PointerEvent) => {
    const v = viewerRef.current;
    if (!v || !schematic || e.button !== 0 || navMode === 'explore') return;
    drag.current = { x: e.clientX, y: e.clientY, moved: false };
    // The move tool: grabbing the selected region drags it (anywhere else the mouse is the viewer's).
    if (ed && !ed.paste && TOOLS[ed.tool].grabs && !e.shiftKey && !measureMode) {
      const g = grabGesture(v, ed, schematic, e.clientX, e.clientY);
      if (g) {
        drag.current.gesture = g;
        v.setControlsEnabled(false);
        deps.setHover(null);
        v.setHover(null);
        return;
      }
    }
    // A box: the selection in the editor, the measurement otherwise.
    if (!ed?.paste && (e.shiftKey || measureMode || (ed && TOOLS[ed.tool].selects))) {
      const a = v.pickCell(e.clientX, e.clientY);
      drag.current.gesture = boxGesture(v, a, {
        onBox: ed ? undefined : (p, q) => deps.setMeasure({ a: p, b: q }),
        finish: (box) => {
          // In the editor the box (or a clicked block, or nothing) is the selection.
          if (ed) ed.setSelection(box);
          if (box) deps.onMeasureDone();
        },
      });
      if (a) {
        v.setControlsEnabled(false);
        deps.setHover(null);
        v.setHover(null);
      }
    }
  };

  const onPointerMove = (e: React.PointerEvent) => {
    const d = drag.current;
    if (d) {
      if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 4) d.moved = true;
      gestureMove(e.clientX, e.clientY);
      return;
    }
    if (navMode !== 'explore') hoverAt(e.clientX, e.clientY);
  };

  const onPointerUp = (e: React.PointerEvent) => {
    const v = viewerRef.current;
    const d = drag.current;
    drag.current = null;
    if (!v || !d || !schematic) return;
    v.setControlsEnabled(true);
    if (d.gesture) {
      d.gesture.up(d.moved);
      return;
    }
    if (d.moved || navMode === 'explore') return;
    const tool = ed ? TOOLS[ed.tool] : null;
    if (ed && (ed.paste || tool?.click)) {
      if (ed.paste) {
        const cell = pasteCellRef.current ?? v.pickPlace(e.clientX, e.clientY);
        if (cell) ed.commitPaste(cell.x, cell.y, cell.z);
      } else {
        tool?.click?.(ed, v, e.clientX, e.clientY);
        // The ghost comes back with the next move: now it would cover what was just put.
        pasteCellRef.current = null;
      }
      deps.setHover(null);
      return;
    }
    // A click: select the block under the cursor.
    const hit = v.pick(e.clientX, e.clientY);
    const sel = hit ? blockAt(hit) : null;
    deps.setSelected(sel);
    v.setSelected(sel);
  };

  const onLeave = useCallback(() => {
    deps.setHover(null);
    viewerRef.current?.setHover(null);
    pasteCellRef.current = null;
    if (ed) viewerRef.current?.setPasteGhost(ed.paste ?? ed.brushClip());
  }, [deps, ed, pasteCellRef, viewerRef]);

  return { onPointerDown, onPointerMove, onPointerUp, onLeave };
}
