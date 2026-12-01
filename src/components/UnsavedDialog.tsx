import { useRef } from 'react';
import { useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Dialog, DialogFooter } from '@/components/ui/dialog';
import { DialogFrame } from './DialogFrame';

/**
 * Asks before a schematic that is not saved is lost (going to the main page, opening another schematic). Shown while
 * `open`; every way out calls one of the handlers. Saving is not offered here: the user cancels and presses "Download".
 */
export function UnsavedDialog({
  open,
  onDiscard,
  onCancel,
}: {
  open: boolean;
  /** Go on without saving. */
  onDiscard: () => void;
  /** Stay. */
  onCancel: () => void;
}) {
  const { t } = useTranslation();
  const cancel = useRef<HTMLButtonElement>(null);
  return (
    <Dialog open={open} onOpenChange={(o) => !o && onCancel()}>
      <DialogFrame
        title={t('unsaved.title')}
        description={t('unsaved.text')}
        className="sm:max-w-xl"
        initialFocus={cancel}
      >
        {/* Cancel is the first in the tab order and the main button, at the right; the buttons are laid out in reverse. */}
        <DialogFooter className="sm:flex-row-reverse sm:justify-start">
          <Button ref={cancel} onClick={onCancel}>
            {t('unsaved.cancel')}
          </Button>
          <Button variant="outline" onClick={onDiscard}>
            {t('unsaved.discard')}
          </Button>
        </DialogFooter>
      </DialogFrame>
    </Dialog>
  );
}
