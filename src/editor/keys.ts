import type { EditorController, Tool } from './controller';

// The editor's keys, apart from the UI: Ctrl+Z/Y/C/X/V/A, Delete, Escape, arrows and PageUp/PageDown (move the
// selection), ⇧Q/⇧E (turn), and V S B X P (tools). Returns whether the key was the editor's.

type Key = Pick<KeyboardEvent, 'code' | 'ctrlKey' | 'metaKey' | 'shiftKey'>;

export function editorKey(editor: EditorController, e: Key): boolean {
  const ctrl = e.ctrlKey || e.metaKey;
  let done = false;
  if (ctrl) {
    if (e.code === 'KeyZ') done = e.shiftKey ? editor.redo() || true : editor.undo() || true;
    else if (e.code === 'KeyY') done = editor.redo() || true;
    else if (e.code === 'KeyC') done = editor.copy() || true;
    else if (e.code === 'KeyX') done = editor.cut() || true;
    else if (e.code === 'KeyV') done = editor.startPaste() || true;
    else if (e.code === 'KeyA') {
      editor.selectAll();
      done = true;
    }
  } else if (e.code === 'Delete' || e.code === 'Backspace') {
    done = editor.clearSelection() || editor.selection !== null;
  } else if (e.code === 'Escape') {
    if (editor.cancelPaste()) done = true;
    else if (editor.selection) {
      editor.setSelection(null);
      done = true;
    }
  } else if (e.code.startsWith('Arrow') || e.code === 'PageUp' || e.code === 'PageDown') {
    // Arrows move the selected region (as on the plan: up is −Z), PageUp / PageDown — up and down.
    const step = e.shiftKey ? 10 : 1;
    const d = {
      ArrowLeft: [-1, 0, 0],
      ArrowRight: [1, 0, 0],
      ArrowUp: [0, 0, -1],
      ArrowDown: [0, 0, 1],
      PageUp: [0, 1, 0],
      PageDown: [0, -1, 0],
    }[e.code];
    if (d && editor.selection) done = editor.moveSelection(d[0] * step, d[1] * step, d[2] * step) || true;
  } else if (e.shiftKey && (e.code === 'KeyQ' || e.code === 'KeyE')) {
    const q = e.code === 'KeyE' ? 1 : -1;
    if (editor.paste) editor.turnPaste(q);
    else editor.turnSelection(q);
    done = true;
  } else if (
    !e.shiftKey &&
    (e.code === 'KeyV' || e.code === 'KeyS' || e.code === 'KeyB' || e.code === 'KeyX' || e.code === 'KeyP')
  ) {
    editor.setTool({ KeyV: 'move', KeyS: 'select', KeyB: 'place', KeyX: 'erase', KeyP: 'pipette' }[e.code] as Tool);
    done = true;
  }
  return done;
}
