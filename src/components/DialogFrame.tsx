import type { ReactNode, RefObject } from 'react';
import { useTranslation } from 'react-i18next';
import { cn } from '@/lib/utils';
import { ScrollArea } from '@/components/ui/scroll-area';
import { DialogClose, DialogContent, DialogDescription, DialogTitle } from '@/components/ui/dialog';
import { FRAME_BAR, FRAME_TITLE, FrameClose } from './Frame';

/**
 * The frame of every dialog of the app, the same as `Frame` (the window of a plugin): a title bar (title, a close cross
 * without a background), a separator, then the body. The body scrolls when the dialog does not fit on the screen. Use inside a
 * `Dialog`.
 */
export function DialogFrame({
  title,
  description,
  className,
  bodyClassName,
  initialFocus,
  children,
}: {
  title: ReactNode;
  /** A line under the title, in the body. */
  description?: ReactNode;
  /** For the dialog itself (its width). */
  className?: string;
  /** For the body (the padding is 4 by default). */
  bodyClassName?: string;
  /** What gets the focus when the dialog opens (by default the first thing that can take it: the close cross). */
  initialFocus?: RefObject<HTMLElement | null>;
  children?: ReactNode;
}) {
  const { t } = useTranslation();
  return (
    <DialogContent
      showCloseButton={false}
      initialFocus={initialFocus}
      className={cn('flex max-h-[90vh] flex-col gap-0 p-0', className)}
    >
      <div className={FRAME_BAR}>
        <DialogTitle className={cn(FRAME_TITLE, 'leading-normal tracking-normal normal-case')}>{title}</DialogTitle>
        <DialogClose render={<FrameClose label={t('dialog.close')} />} />
      </div>
      <ScrollArea className="max-h-[calc(90vh-37px)] min-h-0 flex-1 *:data-[slot=scroll-area-viewport]:max-h-[inherit]">
        <div className={cn('p-4', bodyClassName)}>
          {description && <DialogDescription className="mb-4">{description}</DialogDescription>}
          {children}
        </div>
      </ScrollArea>
    </DialogContent>
  );
}
