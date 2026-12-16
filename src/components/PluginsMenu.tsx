import { Check, Puzzle } from 'lucide-react';
import { type ReactNode, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';

export interface PluginButton {
  id: string;
  name: string;
  icon?: ReactNode;
}

/**
 * One button for all plugins that have a window: a menu with a row per plugin (scales to any number).
 * It sits in the header (opens downwards, with a label).
 */
export function PluginsMenu({
  plugins,
  openPlugin,
  onPlugin,
}: {
  plugins: PluginButton[];
  openPlugin: string | null;
  onPlugin: (id: string) => void;
}) {
  const { t } = useTranslation();
  const [open, setOpen] = useState(false);
  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger render={<Button variant="outline" size="sm" aria-pressed={openPlugin !== null} />}>
        <Puzzle />
        <span className="max-sm:sr-only">{t('plugins.title')}</span>
      </PopoverTrigger>
      <PopoverContent side="bottom" align="end" sideOffset={8} className="w-max min-w-56 gap-0 p-0">
        <ScrollArea className="max-h-[calc(var(--available-height)-2px)] *:data-[slot=scroll-area-viewport]:max-h-[inherit]">
          <div className="p-2">
            <div className="px-2 pt-1.5 pb-2 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
              {t('plugins.builtin')}
            </div>
            {plugins.map((p) => (
              <button
                key={p.id}
                type="button"
                className="flex w-full cursor-pointer items-center gap-2.5 p-2 text-left text-[12.5px] transition-colors hover:bg-muted/60"
                onClick={() => {
                  onPlugin(p.id);
                  setOpen(false);
                }}
              >
                <span className="inline-flex text-muted-foreground **:[svg]:size-3.5">{p.icon}</span>
                <span className="flex-1 whitespace-nowrap">{p.name}</span>
                <span className="inline-flex w-3.5 text-primary **:[svg]:size-3.5">
                  {openPlugin === p.id && <Check />}
                </span>
              </button>
            ))}
          </div>
        </ScrollArea>
      </PopoverContent>
    </Popover>
  );
}
