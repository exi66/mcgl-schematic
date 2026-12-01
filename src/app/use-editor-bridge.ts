import { useEffect, useMemo, useRef, useState } from 'react';
import { blockStats, type BlockStat } from '../components/BlockList';
import { EditorController } from '../editor/controller';
import type { Schematic } from '../schematic/schematic';
import type { ViewportHandle } from '../components/Viewport';
import { useCanEdit } from '@/hooks/use-can-edit';

/**
 * The editor (src/editor) and the document: the editor works on the open schematic, its edits redraw the viewport,
 * make the schematic unsaved and give the block counts again (the schematic is changed in place, so a memo on it
 * does not see them).
 */
export function useEditorBridge({
  schematic,
  viewport,
  markUnsaved,
}: {
  schematic: Schematic | null;
  viewport: ViewportHandle | null;
  markUnsaved: () => void;
}) {
  const editor = useMemo(() => new EditorController(), []);
  /** The editor mode: the schematic can be changed. */
  const [toggled, setToggled] = useState(false);
  /** Not on a phone: the editor needs a keyboard and a mouse. */
  const canEdit = useCanEdit();
  const on = toggled && canEdit;
  const [edited, setEdited] = useState<{ schematic: Schematic; stats: BlockStat[] } | null>(null);

  useEffect(() => {
    editor.attach(schematic);
    if (import.meta.env.DEV) (window as unknown as { __editor: EditorController }).__editor = editor;
  }, [editor, schematic]);

  /** The schematic that is shown: an edit of another one (a plugin's result being made) is not drawn yet. */
  const shown = useRef<Schematic | null>(null);
  useEffect(() => {
    shown.current = schematic;
  }, [schematic]);
  useEffect(() => {
    editor.setOnEdit((box) => {
      if (editor.schematic !== shown.current) return;
      viewport?.refresh(box);
      if (editor.schematic) setEdited({ schematic: editor.schematic, stats: blockStats(editor.schematic) });
      markUnsaved();
    });
  }, [editor, viewport, markUnsaved]);
  useEffect(() => {
    if (!on) editor.cancelPaste();
  }, [editor, on]);

  const loaded = useMemo(() => (schematic ? blockStats(schematic) : []), [schematic]);
  const stats = edited && edited.schematic === schematic ? edited.stats : loaded;
  return { editor, on, toggle: setToggled, stats };
}
