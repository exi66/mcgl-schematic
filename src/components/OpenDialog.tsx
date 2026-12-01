import { FileUp, Link2 } from 'lucide-react';
import { useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { canPickFile, pickSchematicFile } from '../app/pick-file';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';
import { Dialog } from '@/components/ui/dialog';
import { DialogFrame } from './DialogFrame';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Separator } from '@/components/ui/separator';

/** The sides of a new schematic: a whole number from 1 to the limit. */
export const MAX_SIDE = { width: 512, height: 256, length: 512 };

/** One dialog to open a schematic: paste a link or pick / drop a file; or to make an empty one. */
export function OpenDialog({
  open,
  onOpenChange,
  onUrl,
  onFile,
  onCreate,
  onError,
  loading,
}: {
  open: boolean;
  onOpenChange: (o: boolean) => void;
  onUrl: (url: string) => void;
  onFile: (f: File) => void;
  /** An empty schematic of this size (cells along X, Y and Z). */
  onCreate: (width: number, height: number, length: number) => void;
  onError: (message: string) => void;
  loading: boolean;
}) {
  const { t } = useTranslation();
  const [url, setUrl] = useState('');
  const [over, setOver] = useState(false);
  const [size, setSize] = useState({ width: '16', height: '16', length: '16' });
  const fileRef = useRef<HTMLInputElement>(null);

  const pick = (f: File | null | undefined) => {
    if (!f) return;
    onFile(f);
    onOpenChange(false);
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogFrame title={t('open.title')} description={t('open.description')} className="sm:max-w-130">
        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = url.trim();
            if (!v) return;
            onUrl(v);
            onOpenChange(false);
          }}
        >
          <Label htmlFor="open-url">{t('open.link')}</Label>
          <div className="flex gap-2">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute top-1/2 left-2.5 size-4 -translate-y-1/2 text-muted-foreground" />
              <Input
                id="open-url"
                type="url"
                autoFocus
                value={url}
                onChange={(e) => setUrl(e.target.value)}
                placeholder="https://…/build.schematic"
                className="pl-8"
              />
            </div>
            <Button type="submit" disabled={loading || !url.trim()}>
              {t('open.submit')}
            </Button>
          </div>
          <p className="text-xs text-muted-foreground">{t('open.corsHint')}</p>
        </form>

        <div className="my-5 flex items-center gap-3 text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
          <Separator className="flex-1" />
          {t('open.or')}
          <Separator className="flex-1" />
        </div>

        <input
          ref={fileRef}
          type="file"
          accept=".schematic,application/octet-stream"
          className="hidden"
          onChange={(e) => {
            pick(e.target.files?.[0]);
            e.target.value = '';
          }}
        />
        <button
          type="button"
          onClick={() => {
            if (!canPickFile()) fileRef.current?.click();
            else pickSchematicFile().then(pick, (e: Error) => onError(e.message));
          }}
          onDragOver={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOver(true);
          }}
          onDragLeave={() => setOver(false)}
          onDrop={(e) => {
            e.preventDefault();
            e.stopPropagation();
            setOver(false);
            pick(e.dataTransfer.files[0]);
          }}
          className={cn(
            'flex w-full flex-col items-center gap-2 border-2 border-dashed px-4 py-8 text-center transition-colors',
            over && open ? 'border-primary bg-primary/10' : 'hover:border-foreground/30 hover:bg-muted/50',
          )}
        >
          <FileUp className="size-7 text-muted-foreground" />
          <span className="text-sm font-medium">{t('open.dropzone')}</span>
          <span className="text-xs text-muted-foreground">.schematic (MCEdit)</span>
        </button>

        <div className="my-5 flex items-center gap-3 text-[11px] tracking-[0.14em] text-muted-foreground uppercase">
          <Separator className="flex-1" />
          {t('open.or')}
          <Separator className="flex-1" />
        </div>

        <form
          className="flex flex-col gap-2"
          onSubmit={(e) => {
            e.preventDefault();
            const v = (key: keyof typeof MAX_SIDE) =>
              Math.max(1, Math.min(MAX_SIDE[key], Math.round(Number(size[key])) || 1));
            onCreate(v('width'), v('height'), v('length'));
            onOpenChange(false);
          }}
        >
          <Label>{t('open.createTitle')}</Label>
          <div className="flex items-end gap-2">
            {(['width', 'height', 'length'] as const).map((key) => (
              <div key={key} className="flex-1 space-y-1">
                <Label htmlFor={`open-${key}`} className="text-xs text-muted-foreground">
                  {t(`open.${key}`)}
                </Label>
                <Input
                  id={`open-${key}`}
                  type="number"
                  min={1}
                  max={MAX_SIDE[key]}
                  value={size[key]}
                  onChange={(e) => setSize((s) => ({ ...s, [key]: e.target.value }))}
                  className="text-center tabular-nums [appearance:textfield] [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
                />
              </div>
            ))}
            <Button type="submit" variant="outline" disabled={loading}>
              {t('open.create')}
            </Button>
          </div>
        </form>
      </DialogFrame>
    </Dialog>
  );
}
