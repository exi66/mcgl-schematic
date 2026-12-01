import { useEffect } from 'react';
import type { NavMode } from '../render/viewer';
import type { Schematic } from '../schematic/schematic';
import type { EditorController } from '../editor/controller';
import { editorKey } from '../editor/keys';

// The keys of the app: the viewer's (view, slice, panels) and the editor's (see editor/keys.ts). The list the user
// sees is components/HotkeysDialog.tsx.

/** A key typed into a field is not a hotkey. */
export const isTyping = (e: KeyboardEvent) => {
  const t = e.target as HTMLElement | null;
  return !!t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable);
};

const exploring = (navMode: NavMode) => navMode === 'explore' && document.pointerLockElement !== null;

/** What the viewer's keys do; the app gives them. */
export interface ViewerActions {
  setNavMode(mode: NavMode): void;
  fit(): void;
  rotate(dir: -1 | 1): void;
  toggleSlice(): void;
  stepSlice(delta: number): void;
  isolateSlice(): void;
  toggleOrtho(): void;
  toggleGrid(): void;
  toggleSidebar(): void;
  toggleFullscreen(): void;
  toggleHelp(): void;
  /** Esc: clears the measuring or the selected block, or, if there is none, leaves the measuring mode. */
  escape(): void;
}

/** The viewer's hotkeys (as in shulkr). They work while a schematic is open. */
export function useViewerHotkeys(schematic: Schematic | null, navMode: NavMode, a: ViewerActions): void {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.ctrlKey || e.metaKey || e.altKey) return;
      if (!schematic) return;
      const k = e.key;
      if (k === '1') a.setNavMode('orbit');
      else if (k === '2') a.setNavMode('plan');
      else if (k === '3') a.setNavMode('explore');
      else if (exploring(navMode)) return;
      else if (k === 'r' || k === 'R' || k === 'к' || k === 'К') a.fit();
      else if (e.code === 'KeyL') a.toggleSlice();
      else if (e.code === 'KeyQ') a.rotate(-1);
      else if (e.code === 'KeyE') a.rotate(1);
      else if (e.code === 'KeyO') a.toggleOrtho();
      else if (e.code === 'KeyG') a.toggleGrid();
      else if (e.code === 'BracketRight') a.stepSlice(e.shiftKey ? 10 : 1);
      else if (e.code === 'BracketLeft') a.stepSlice(e.shiftKey ? -10 : -1);
      else if (e.code === 'KeyI') a.isolateSlice();
      else if (e.code === 'KeyM') a.toggleSidebar();
      else if (e.code === 'KeyF') a.toggleFullscreen();
      else if (k === '?' || (e.code === 'Slash' && e.shiftKey)) a.toggleHelp();
      else if (k === 'Escape') a.escape();
      else return;
      e.preventDefault();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [schematic, navMode, a]);
}

/** The editor's hotkeys. They come before the viewer's (the capture phase), so Ctrl+Z, ⇧Q and the like are the editor's. */
export function useEditorHotkeys(editor: EditorController, on: boolean, schematic: Schematic | null, navMode: NavMode) {
  useEffect(() => {
    if (!on || !schematic) return;
    const onKey = (e: KeyboardEvent) => {
      if (isTyping(e) || e.altKey || exploring(navMode)) return;
      if (!editorKey(editor, e)) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    };
    window.addEventListener('keydown', onKey, true);
    return () => window.removeEventListener('keydown', onKey, true);
  }, [editor, on, schematic, navMode]);
}
