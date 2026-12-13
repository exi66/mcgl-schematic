import { Check, CircleAlert, Plus, Puzzle, RotateCcw, Trash2 } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';
import { Separator } from '@/components/ui/separator';
import { Spinner } from '@/components/ui/spinner';
import type { ExternalPlugin } from '../plugins/external';

export interface PluginButton {
  id: string;
  name: string;
  icon?: ReactNode;
}

const groupClass = 'px-2 pt-1.5 pb-2 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase';
const rowClass =
  'flex w-full min-w-0 cursor-pointer items-center gap-2.5 p-2 text-left text-[12.5px] transition-colors hover:bg-muted/60 disabled:cursor-default disabled:hover:bg-transparent';

function Row({
  name,
  icon,
  mark,
  disabled,
  title,
  onClick,
}: {
  name: string;
  icon?: ReactNode;
  mark?: ReactNode;
  disabled?: boolean;
  title?: string;
  onClick: () => void;
}) {
  return (
    <button type="button" className={rowClass} disabled={disabled} title={title} onClick={onClick}>
      <span className="inline-flex w-3.5 text-muted-foreground **:[svg]:size-3.5">{icon ?? <Puzzle />}</span>
      <span className="max-w-64 flex-1 truncate">{name}</span>
      <span className="inline-flex w-3.5 text-primary **:[svg]:size-3.5">{mark}</span>
    </button>
  );
}

/**
 * One button for all plugins: the built-in ones that have a window, then the third-party ones (with what manages
 * them). It sits in the header (opens downwards, with a label).
 */
export function PluginsMenu({
  builtin,
  external,
  removedDefaults,
  openPlugin,
  onPlugin,
  onExternal,
  onRemove,
  onAdd,
  onRestore,
}: {
  builtin: PluginButton[];
  external: readonly ExternalPlugin[];
  removedDefaults: boolean;
  openPlugin: string | null;
  onPlugin: (id: string) => void;
  onExternal: (plugin: ExternalPlugin) => void;
  onRemove: (plugin: ExternalPlugin) => void;
  onAdd: () => void;
  onRestore: () => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  const pick = (action: () => void) => () => {
    action();
    setOpen(false);
  };
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" size="sm" aria-pressed={openPlugin !== null} />}>
        <Puzzle />
        <span className="max-sm:sr-only">{t('plugins.title')}</span>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" sideOffset={8} className="w-max min-w-64 gap-0 p-0">
        <ScrollArea className="max-h-[calc(var(--available-height)-2px)] *:data-[slot=scroll-area-viewport]:max-h-[inherit]">
          <div className="p-2">
            <div className={groupClass}>{t('plugins.builtin')}</div>
            {builtin.map((p) => (
              <Row
                key={p.id}
                name={p.name}
                icon={p.icon}
                mark={openPlugin === p.id && <Check />}
                onClick={pick(() => onPlugin(p.id))}
              />
            ))}
            <Separator className="my-1" />
            <div className={groupClass}>{t('plugins.external')}</div>
            {external.map((p) => (
              <div key={p.url} className="flex items-center gap-1">
                <Row
                  name={p.name}
                  icon={p.plugin?.icon}
                  title={p.error ? t(`plugins.errors.${p.error}`) : p.url}
                  // a loaded plugin without a window adds to the app's windows only: there is nothing to open
                  disabled={p.plugin !== null && !p.plugin.Window}
                  mark={
                    p.status === 'loading' ? (
                      <Spinner />
                    ) : p.status === 'failed' ? (
                      <CircleAlert className="text-destructive" />
                    ) : (
                      openPlugin === p.id && <Check />
                    )
                  }
                  onClick={pick(() => onExternal(p))}
                />
                <Button
                  variant="ghost"
                  size="icon-xs"
                  className="shrink-0 text-muted-foreground"
                  aria-label={t('plugins.remove', { name: p.name })}
                  title={t('plugins.remove', { name: p.name })}
                  onClick={() => onRemove(p)}
                >
                  <Trash2 />
                </Button>
              </div>
            ))}
            <Row name={t('plugins.add.open')} icon={<Plus />} onClick={pick(onAdd)} />
            {removedDefaults && <Row name={t('plugins.restore')} icon={<RotateCcw />} onClick={onRestore} />}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
