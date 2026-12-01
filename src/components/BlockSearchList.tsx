import { useDeferredValue, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { variantName } from '../blocks/pool';
import { searchPalette, type PaletteEntry } from '../editor/palette';
import { BlockIcon } from './BlockIcon';
import { Input } from '@/components/ui/input';
import { ScrollArea } from '@/components/ui/scroll-area';
import { cn } from '@/lib/utils';

/** The most rows drawn at once (a search narrows it). */
const MAX_ROWS = 250;

/** The icon and the name of a block variant. */
export function BlockChip({ id, meta, className }: { id: number; meta: number; className?: string }) {
  return (
    <span className={cn('flex min-w-0 items-center gap-2', className)}>
      <BlockIcon id={id} meta={meta} size={20} />
      <span className="truncate">{variantName(id, meta)}</span>
    </span>
  );
}

/**
 * Pick a block: a search field over a list of every block the viewer draws (name, id or "id:meta"). The editor uses it
 * for the block in hand; a plugin can use it wherever the user chooses a block.
 */
export function BlockSearchList({
  active,
  onPick,
  search = searchPalette,
  className,
}: {
  /** Whether the entry is the chosen one (highlighted). */
  active?: (e: PaletteEntry) => boolean;
  onPick: (e: PaletteEntry) => void;
  /** What the list offers for a query (default: every block of the game that is drawn). */
  search?: (query: string) => PaletteEntry[];
  className?: string;
}) {
  const { t } = useTranslation();
  const [query, setQuery] = useState('');
  const deferred = useDeferredValue(query);
  const rows = search(deferred);
  const shown = rows.slice(0, MAX_ROWS);
  return (
    <>
      <Input
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        placeholder={t('editor.search')}
        aria-label={t('editor.search')}
        className="h-8 text-sm"
      />
      <ScrollArea className={cn('h-44 border', className)}>
        <ul className="p-0.5">
          {shown.map((e) => (
            <li key={`${e.id}:${e.meta}`}>
              <button
                type="button"
                onClick={() => onPick(e)}
                className={cn(
                  'flex w-full items-center justify-between gap-2 px-1.5 py-1 text-left text-xs hover:bg-muted',
                  active?.(e) && 'bg-primary/15',
                )}
              >
                <BlockChip id={e.id} meta={e.meta} />
                <span className="shrink-0 text-muted-foreground tabular-nums">
                  {e.id}:{e.meta}
                </span>
              </button>
            </li>
          ))}
          {rows.length === 0 && <li className="p-2 text-xs text-muted-foreground">{t('editor.nothingFound')}</li>}
          {rows.length > shown.length && (
            <li className="p-2 text-xs text-muted-foreground">
              {t('editor.moreRows', { count: rows.length - shown.length })}
            </li>
          )}
        </ul>
      </ScrollArea>
    </>
  );
}
