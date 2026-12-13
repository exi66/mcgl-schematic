import { TriangleAlert } from 'lucide-react';
import { useRef, useState, type FormEvent } from 'react';
import { useTranslation } from 'react-i18next';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Spinner } from '@/components/ui/spinner';
import { addPlugin, PluginLoadError, type LoadErrorCode } from '../plugins/external';
import { DialogFrame } from './DialogFrame';

/** Connects a third-party plugin by its address, after saying what that means. */
export function AddPluginDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (open: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogFrame title={t('plugins.add.title')} className="sm:max-w-xl">
        {/* mounted with the dialog: a new one starts empty */}
        <AddForm onDone={() => onOpenChange(false)} />
      </DialogFrame>
    </Dialog>
  );
}

function AddForm({ onDone }: { onDone: () => void }) {
  const { t } = useTranslation();
  const [url, setUrl] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<LoadErrorCode | null>(null);
  const alive = useRef(true);

  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setBusy(true);
    setError(null);
    alive.current = true;
    try {
      await addPlugin(url);
      onDone();
    } catch (err) {
      if (alive.current) setError(err instanceof PluginLoadError ? err.code : 'format');
    } finally {
      if (alive.current) setBusy(false);
    }
  };

  return (
    <form onSubmit={(e) => void submit(e)} className="space-y-4">
      <Alert variant="destructive">
        <TriangleAlert />
        <AlertDescription className="text-xs">{t('plugins.add.warning')}</AlertDescription>
      </Alert>
      <Input
        value={url}
        onChange={(e) => setUrl(e.target.value)}
        placeholder="https://…/plugin.js"
        aria-label={t('plugins.add.url')}
        spellCheck={false}
        autoComplete="off"
      />
      {error && <p className="text-xs text-destructive">{t(`plugins.errors.${error}`)}</p>}
      <DialogFooter>
        <Button type="submit" disabled={busy || !url.trim()}>
          {busy && <Spinner />}
          {t('plugins.add.confirm')}
        </Button>
      </DialogFooter>
    </form>
  );
}
