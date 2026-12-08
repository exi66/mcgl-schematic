import { Check, ChevronDown, Search } from 'lucide-react';
import { useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { Checkbox } from '@/components/ui/checkbox';
import { Input } from '@/components/ui/input';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { brightnessLevels } from '../core/color/colors';
import { SHADE_LEVEL } from '../core/convert';
import { blockKey, type PaletteBlock, type PaletteColor } from '../core/color/palette';
import { PRESETS, type PresetId } from '../core/color/presets';

const hex = (rgb: number) => `#${rgb.toString(16).padStart(6, '0')}`;

/** Height of a row in px: the list is virtual, so every row has the same one. */
const ROW = 38;
/** Rows drawn above and below the visible ones. */
const OVERSCAN = 6;
/** The list is at most this tall (26rem), in px. */
const LIST_HEIGHT = 416;

/** The colour of a block on the map. */
function Swatch({ rgb }: { rgb: number }) {
  return (
    <span
      className="h-6 w-6 shrink-0 border"
      style={{ backgroundColor: hex(brightnessLevels(rgb)[SHADE_LEVEL.base]) }}
    />
  );
}

/** What to know about a block before building with it. */
function Flags({ block }: { block: PaletteBlock }) {
  const { t } = useTranslation();
  return (
    <>
      {block.unavailable && (
        <Badge variant="secondary" className="shrink-0">
          {t('mapart.unavailable')}
        </Badge>
      )}
      {block.dangerous && (
        <Badge variant="destructive" className="shrink-0">
          {t('mapart.dangerous')}
        </Badge>
      )}
      {block.falling && <Badge className="shrink-0 text-sky-600 dark:text-sky-400">{t('mapart.falling')}</Badge>}
      {block.expensive && (
        <Badge className="shrink-0 text-violet-600 dark:text-violet-400">{t('mapart.expensive')}</Badge>
      )}
      {block.burning && <Badge className="shrink-0 text-orange-600 dark:text-orange-400">{t('mapart.burning')}</Badge>}
    </>
  );
}

/**
 * The blocks of the map, grouped by colour (as in Cartographer): a click on a row switches the colour on or off, a
 * button at the right of the row picks which of the blocks of the colour is built (the best is the default). The
 * list scrolls in its own box and is virtual: only the rows in view (and a few around them) are drawn.
 */
export function PalettePicker({
  colors,
  enabled,
  chosen,
  usage,
  onToggle,
  onChoose,
  onAll,
  onPreset,
}: {
  colors: readonly PaletteColor[];
  enabled: (c: PaletteColor) => boolean;
  chosen: (c: PaletteColor) => PaletteBlock;
  /** How many pixels of the picture have each colour (key → count). */
  usage: ReadonlyMap<string, number>;
  onToggle: (c: PaletteColor, on: boolean) => void;
  onChoose: (c: PaletteColor, b: PaletteBlock) => void;
  /** Every colour on or off. */
  onAll: (on: boolean) => void;
  onPreset: (id: PresetId) => void;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  /** The colour whose list of blocks is open. */
  const [open, setOpen] = useState<string | null>(null);
  const q = query.trim().toLowerCase();
  const shown = useMemo(
    () => (q ? colors.filter((c) => c.blocks.some((b) => b.name.toLowerCase().includes(q))) : colors),
    [colors, q],
  );
  const on = colors.filter(enabled).length;

  // The scrolled part of the list: the scroll events of its box are caught here (they do not bubble, the capture does).
  const box = useRef<HTMLDivElement>(null);
  /** The first row in view; the state changes only when the scroll crosses a row, so few renders. */
  const [topRow, setTopRow] = useState(0);
  const onScroll = (e: React.UIEvent) => {
    const viewport = e.target as HTMLElement;
    // Only the list's own box, not the scroll area of a popover opened in a row.
    if (!viewport.parentElement?.hasAttribute('data-palette-list')) return;
    setTopRow(Math.floor(viewport.scrollTop / ROW));
  };
  // A new search starts from the top.
  const [seenQ, setSeenQ] = useState(q);
  if (seenQ !== q) {
    setSeenQ(q);
    setTopRow(0);
  }
  useEffect(() => {
    const viewport = box.current?.querySelector<HTMLElement>('[data-palette-list] > [data-slot=scroll-area-viewport]');
    if (viewport) viewport.scrollTop = 0;
  }, [q]);

  const first = Math.max(0, topRow - OVERSCAN);
  const last = Math.min(shown.length, topRow + Math.ceil(LIST_HEIGHT / ROW) + 1 + OVERSCAN);

  return (
    <div className="space-y-2">
      <div className="relative">
        <Search className="pointer-events-none absolute top-1/2 left-0 size-3.5 -translate-y-1/2 text-muted-foreground" />
        <Input
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('mapart.search')}
          aria-label={t('mapart.search')}
          className="h-8 pl-5 text-xs md:text-xs"
        />
      </div>
      <div className="flex flex-wrap gap-1.5">
        {PRESETS.map((p) => (
          <Button key={p.id} variant="outline" size="xs" onClick={() => onPreset(p.id)}>
            {t(`mapart.presets.${p.id}`)}
          </Button>
        ))}
      </div>
      <div className="flex items-center gap-1">
        <span className="flex-1 text-[11px] text-muted-foreground tabular-nums">
          {t('mapart.colorsOn', { on, total: colors.length })}
        </span>
        <Button variant="ghost" size="xs" onClick={() => onAll(true)}>
          {t('mapart.all')}
        </Button>
        <Button variant="ghost" size="xs" onClick={() => onAll(false)}>
          {t('mapart.none')}
        </Button>
      </div>
      <div ref={box} onScrollCapture={onScroll}>
        <ScrollArea data-palette-list className="max-h-104 border *:data-[slot=scroll-area-viewport]:max-h-[inherit]">
          {shown.length === 0 && <div className="p-3 text-xs text-muted-foreground">{t('mapart.nothingFound')}</div>}
          {/* The scrollbar has its own strip at the right, not over the rows. */}
          <div className="relative mr-3" style={{ height: shown.length * ROW }}>
            {shown.slice(first, last).map((c, k) => {
              const block = chosen(c);
              const isOn = enabled(c);
              const used = usage.get(c.key) ?? 0;
              return (
                // The whole row is the label of the checkbox: a click anywhere on it switches the colour.
                <label
                  key={c.key}
                  style={{ position: 'absolute', top: (first + k) * ROW, left: 0, right: 0, height: ROW }}
                  className={cn(
                    'flex cursor-pointer items-center gap-2.5 border-b px-2 transition-colors hover:bg-muted/50',
                    !isOn && 'text-muted-foreground',
                  )}
                >
                  <Checkbox checked={isOn} onCheckedChange={(v) => onToggle(c, v)} aria-label={block.name} />
                  <Swatch rgb={c.rgb} />
                  <span className="flex min-w-0 flex-1 items-baseline gap-1.5 text-xs">
                    <span className="truncate">{block.name}</span>
                    <Flags block={block} />
                  </span>
                  {used > 0 && <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">{used}</span>}
                  {c.blocks.length > 1 && (
                    // Several blocks show this colour: a button (not part of the label's click) picks one.
                    <Popover open={open === c.key} onOpenChange={(o) => setOpen(o ? c.key : null)}>
                      <PopoverTrigger
                        render={
                          <button
                            type="button"
                            aria-label={t('mapart.chooseBlock')}
                            title={t('mapart.chooseBlock')}
                            className="inline-flex shrink-0 cursor-pointer items-center gap-0.5 px-1 py-0.5 text-muted-foreground hover:bg-muted hover:text-foreground"
                          />
                        }
                      >
                        <span className="text-[10px] tabular-nums">{c.blocks.length}</span>
                        <ChevronDown className="size-3" />
                      </PopoverTrigger>
                      <PopoverContent side="bottom" align="end" sideOffset={4} className="w-72 gap-0 p-1">
                        <ScrollArea className="max-h-64 *:data-[slot=scroll-area-viewport]:max-h-[inherit]">
                          {c.blocks.map((b) => (
                            <button
                              key={blockKey(b)}
                              type="button"
                              className="flex w-full cursor-pointer items-baseline gap-2 px-2 py-1.5 text-left text-xs transition-colors hover:bg-muted/60"
                              onClick={() => {
                                onChoose(c, b);
                                setOpen(null);
                              }}
                            >
                              <span className="inline-flex w-3.5 shrink-0 self-center text-primary **:[svg]:size-3.5">
                                {blockKey(b) === blockKey(block) && <Check />}
                              </span>
                              <span className="flex-1 truncate">{b.name}</span>
                              <Flags block={b} />
                              <span className="shrink-0 text-[10px] text-muted-foreground tabular-nums">
                                {blockKey(b)}
                              </span>
                            </button>
                          ))}
                        </ScrollArea>
                      </PopoverContent>
                    </Popover>
                  )}
                </label>
              );
            })}
          </div>
        </ScrollArea>
      </div>
    </div>
  );
}
