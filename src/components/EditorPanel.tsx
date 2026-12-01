import {
  BoxSelect,
  ClipboardPaste,
  Copy,
  Cuboid,
  Eraser,
  FlipHorizontal2,
  FlipVertical2,
  PaintBucket,
  Move,
  Pipette,
  Redo2,
  RotateCcw,
  RotateCw,
  Scissors,
  Trash2,
  Undo2,
} from 'lucide-react';
import { type ReactNode, useDeferredValue, useState, useSyncExternalStore } from 'react';
import { useTranslation } from 'react-i18next';
import { variantName } from '../blocks/pool';
import type { EditorController, Tool } from '../editor/controller';
import { boxSize } from '../schematic/box';
import { searchPalette, type PaletteEntry } from '../editor/palette';
import { BlockIcon } from './BlockIcon';
import { FrameClose } from './Frame';
import { Tip } from './Tip';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Toggle } from '@/components/ui/toggle';
import { cn } from '@/lib/utils';

/** The most rows of the block list drawn at once (a search narrows it). */
const MAX_ROWS = 250;

const TOOLS: { tool: Tool; hotkey: string; icon: ReactNode }[] = [
  { tool: 'move', hotkey: 'V', icon: <Move /> },
  { tool: 'select', hotkey: 'S', icon: <BoxSelect /> },
  { tool: 'place', hotkey: 'B', icon: <Cuboid /> },
  { tool: 'erase', hotkey: 'X', icon: <Eraser /> },
  { tool: 'pipette', hotkey: 'P', icon: <Pipette /> },
];

const toolClass =
  'h-9 min-w-9 px-2.5 aria-pressed:bg-primary aria-pressed:text-primary-foreground [&_svg:not([class*=size-])]:size-4';
const actionClass = 'h-8 justify-start gap-1.5 px-2 text-xs [&_svg:not([class*=size-])]:size-3.5';

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 border-b p-2.5 last:border-b-0">
      <h3 className="text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">{title}</h3>
      {children}
    </section>
  );
}

/** The two ends of the selection along an axis, as numbers (cells count from 0, as in the measuring card). */
function RangeRow({
  axis,
  from,
  to,
  max,
  onChange,
}: {
  axis: string;
  from: number;
  to: number;
  max: number;
  onChange: (from: number, to: number) => void;
}) {
  const field = (value: number, set: (v: number) => void, label: string) => (
    <Input
      type="number"
      min={0}
      max={max}
      value={value}
      aria-label={label}
      className="h-7 [appearance:textfield] px-1.5 text-center text-xs tabular-nums [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
      onChange={(e) => {
        const v = Number.parseInt(e.target.value, 10);
        if (Number.isFinite(v)) set(Math.max(0, Math.min(max, v)));
      }}
    />
  );
  return (
    <>
      <span className="text-xs font-semibold text-muted-foreground uppercase">{axis}</span>
      {field(from, (v) => onChange(v, to), `${axis} →`)}
      {field(to, (v) => onChange(from, v), `${axis} ←`)}
    </>
  );
}

function BlockChip({ id, meta, className }: { id: number; meta: number; className?: string }) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2', className)}>
      <BlockIcon id={id} meta={meta} size={20} />
      <span className="truncate">{variantName(id, meta)}</span>
    </span>
  );
}

/** The editor's panel on the right of the viewport: tools, the block in hand, the selection, history. */
export function EditorPanel({ editor, onClose }: { editor: EditorController; onClose: () => void }) {
  const { t, i18n } = useTranslation();
  useSyncExternalStore(editor.subscribe, editor.getSnapshot);
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);

  const rows = searchPalette(deferred);
  const shown = rows.slice(0, MAX_ROWS);
  const sel = editor.selection;
  const size = sel ? boxSize(sel) : null;
  const fmt = new Intl.NumberFormat(i18n.language);
  const pick = (e: PaletteEntry) => {
    editor.setBrush({ id: e.id, meta: e.meta });
    if (editor.tool !== 'place') editor.setTool('place');
  };

  /** A button with only an icon (the label and the key are in the tooltip). */
  const action = (label: string, hotkey: string | undefined, icon: ReactNode, run: () => void, disabled = false) => (
    <Tip content={hotkey ? `${label}  ${hotkey}` : label}>
      <Button
        variant="outline"
        size="icon-sm"
        aria-label={label}
        disabled={disabled}
        className="h-8 w-full [&_svg:not([class*=size-])]:size-4"
        onClick={run}
      >
        {icon}
      </Button>
    </Tip>
  );
  const none = !sel && !editor.paste;
  const turn = (q: number) => (editor.paste ? editor.turnPaste(q) : editor.turnSelection(q));
  const mirror = (axis: 'x' | 'z') => (editor.paste ? editor.mirrorPaste(axis) : editor.mirrorSelection(axis));

  return (
    <>
      <div className="flex items-center gap-3 px-3 pt-3 pb-1">
        <h2 className="flex-1 text-xs font-semibold tracking-wide text-muted-foreground uppercase">
          {t('editor.title')}
        </h2>
        <FrameClose label={t('editor.close')} onClick={onClose} />
      </div>
      <ScrollArea className="min-h-0 flex-1">
        <Section title={t('editor.tools')}>
          <div className="flex items-center gap-1">
            {TOOLS.map(({ tool, hotkey, icon }) => (
              <Tip key={tool} content={`${t(`editor.toolNames.${tool}`)}  ${hotkey}`}>
                <Toggle
                  aria-label={t(`editor.toolNames.${tool}`)}
                  pressed={editor.tool === tool}
                  onPressedChange={() => editor.setTool(tool)}
                  className={toolClass}
                >
                  {icon}
                </Toggle>
              </Tip>
            ))}
            <span className="mx-1 h-6 w-px bg-border" />
            <Tip content={`${t('editor.undo')}  Ctrl+Z`}>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('editor.undo')}
                disabled={!editor.history.canUndo}
                onClick={() => editor.undo()}
              >
                <Undo2 />
              </Button>
            </Tip>
            <Tip content={`${t('editor.redo')}  Ctrl+Y`}>
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={t('editor.redo')}
                disabled={!editor.history.canRedo}
                onClick={() => editor.redo()}
              >
                <Redo2 />
              </Button>
            </Tip>
          </div>
        </Section>

        <Section title={t('editor.hand')}>
          <div className="flex items-center justify-between gap-2 text-sm">
            <BlockChip id={editor.brush.id} meta={editor.brush.meta} />
            <span className="shrink-0 text-xs text-muted-foreground tabular-nums">
              {editor.brush.id}:{editor.brush.meta}
            </span>
          </div>
          <Input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={t('editor.search')}
            aria-label={t('editor.search')}
            className="h-8 text-sm"
          />
          <ScrollArea className="h-44 border">
            <ul className="p-0.5">
              {shown.map((e) => {
                const active = editor.brush.id === e.id && editor.brush.meta === e.meta;
                return (
                  <li key={`${e.id}:${e.meta}`}>
                    <button
                      type="button"
                      onClick={() => pick(e)}
                      className={cn(
                        'flex w-full items-center justify-between gap-2 px-1.5 py-1 text-left text-xs hover:bg-muted',
                        active && 'bg-primary/15',
                      )}
                    >
                      <BlockChip id={e.id} meta={e.meta} />
                      <span className="shrink-0 text-muted-foreground tabular-nums">
                        {e.id}:{e.meta}
                      </span>
                    </button>
                  </li>
                );
              })}
              {rows.length === 0 && <li className="p-2 text-xs text-muted-foreground">{t('editor.nothingFound')}</li>}
              {rows.length > shown.length && (
                <li className="p-2 text-xs text-muted-foreground">
                  {t('editor.moreRows', { count: rows.length - shown.length })}
                </li>
              )}
            </ul>
          </ScrollArea>
        </Section>

        <Section title={t('editor.selection')}>
          {size && (
            <p className="text-xs text-muted-foreground tabular-nums">
              {size.w} × {size.h} × {size.l} ·{' '}
              {t('measure.cells', {
                count: size.w * size.h * size.l,
                formatted: fmt.format(size.w * size.h * size.l),
              })}
            </p>
          )}
          {sel && editor.schematic && (
            <div className="grid grid-cols-[1.25rem_minmax(0,1fr)_minmax(0,1fr)] items-center gap-x-1.5 gap-y-1">
              <span />
              <span className="text-center text-[10px] tracking-wide text-muted-foreground uppercase">
                {t('editor.from')}
              </span>
              <span className="text-center text-[10px] tracking-wide text-muted-foreground uppercase">
                {t('editor.to')}
              </span>
              <RangeRow
                axis="x"
                from={sel.x0}
                to={sel.x1}
                max={editor.schematic.width - 1}
                onChange={(a, b) => editor.setSelection({ ...sel, x0: Math.min(a, b), x1: Math.max(a, b) })}
              />
              <RangeRow
                axis="y"
                from={sel.y0}
                to={sel.y1}
                max={editor.schematic.height - 1}
                onChange={(a, b) => editor.setSelection({ ...sel, y0: Math.min(a, b), y1: Math.max(a, b) })}
              />
              <RangeRow
                axis="z"
                from={sel.z0}
                to={sel.z1}
                max={editor.schematic.length - 1}
                onChange={(a, b) => editor.setSelection({ ...sel, z0: Math.min(a, b), z1: Math.max(a, b) })}
              />
            </div>
          )}
          <div className="flex gap-1">
            <Button
              variant="outline"
              className={cn(actionClass, 'flex-1 justify-center')}
              onClick={() => editor.selectAll()}
            >
              {t('editor.selectAll')}
            </Button>
            <Button
              variant="outline"
              className={cn(actionClass, 'flex-1 justify-center')}
              disabled={!sel}
              onClick={() => sel && editor.setSelection({ ...sel, y0: 0, y1: editor.schematic!.height - 1 })}
            >
              {t('editor.fullHeight')}
            </Button>
          </div>
          <div className="space-y-1">
            <div className="grid grid-cols-5 gap-1">
              {action(t('editor.fill'), undefined, <PaintBucket />, () => editor.fillSelection(), !sel)}
              {action(t('editor.clear'), 'Del', <Trash2 />, () => editor.clearSelection(), !sel)}
              {action(t('editor.copy'), 'Ctrl+C', <Copy />, () => editor.copy(), !sel)}
              {action(t('editor.cut'), 'Ctrl+X', <Scissors />, () => editor.cut(), !sel)}
              {action(t('editor.paste'), 'Ctrl+V', <ClipboardPaste />, () => editor.startPaste(), !editor.clipboard)}
            </div>
            <div className="grid grid-cols-4 gap-1">
              {action(t('editor.turnLeft'), '⇧Q', <RotateCcw />, () => turn(-1), none)}
              {action(t('editor.turnRight'), '⇧E', <RotateCw />, () => turn(1), none)}
              {action(t('editor.mirrorX'), undefined, <FlipHorizontal2 />, () => mirror('x'), none)}
              {action(t('editor.mirrorZ'), undefined, <FlipVertical2 />, () => mirror('z'), none)}
            </div>
          </div>
          <div className="flex items-center gap-2">
            <Checkbox
              id="editor-skip-air"
              checked={editor.skipAir}
              onCheckedChange={(v) => editor.setSkipAir(v === true)}
            />
            <Label htmlFor="editor-skip-air" className="text-xs">
              {t('editor.skipAir')}
            </Label>
          </div>
          {editor.paste && (
            <p className="text-xs text-primary">
              {t('editor.pasting', { w: editor.paste.width, h: editor.paste.height, l: editor.paste.length })}
            </p>
          )}
        </Section>
      </ScrollArea>
    </>
  );
}
