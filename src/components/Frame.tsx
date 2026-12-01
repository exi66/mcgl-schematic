import { X } from 'lucide-react';
import type { ComponentProps, ReactNode } from 'react';
import { cn } from '@/lib/utils';
import { Button } from '@/components/ui/button';

// The frame of every window and panel of the app that floats over the page: a plugin window, the dialogs, the cards
// over the viewport, the slice panel, the toolbar, the small status plates. One surface and one title bar, so they
// all look the same.

/** The surface: border, background, shadow. */
export const FRAME_SURFACE = 'border bg-card/95 shadow-lg backdrop-blur';
/** The title bar: the title, then what the window offers, then the close cross; a separator under it. */
export const FRAME_BAR = 'flex shrink-0 items-center gap-2 border-b py-1 pr-1 pl-3';
export const FRAME_TITLE = 'min-w-0 flex-1 truncate text-sm font-semibold';

/** The close cross of a title bar (no background). It also serves as the element of a dialog's close button. */
export function FrameClose({ label, ...props }: Omit<ComponentProps<typeof Button>, 'aria-label'> & { label: string }) {
  return (
    <Button variant="ghost" size="icon-xs" className="text-muted-foreground" aria-label={label} {...props}>
      <X />
    </Button>
  );
}

/**
 * A floating panel. With a `title` it has a title bar (title, `actions`, the close cross when `onClose` is given,
 * a separator); without one it is headless: just the surface and the body, for hints and plates that have no controls.
 * `className` is for the panel itself (position, width), `bodyClassName` for what is under the bar.
 */
export function Frame({
  title,
  actions,
  onClose,
  closeLabel,
  headerProps,
  className,
  bodyClassName,
  children,
  ...rest
}: Omit<ComponentProps<'div'>, 'title'> & {
  title?: ReactNode;
  /** Between the title and the close cross. */
  actions?: ReactNode;
  onClose?: () => void;
  /** The accessible name of the close cross. */
  closeLabel?: string;
  /** For the title bar (a plugin window is dragged by it). */
  headerProps?: ComponentProps<'div'>;
  bodyClassName?: string;
}) {
  return (
    <div className={cn('flex flex-col', FRAME_SURFACE, className)} {...rest}>
      {title !== undefined && (
        <div {...headerProps} className={cn(FRAME_BAR, 'select-none', headerProps?.className)}>
          <div className={FRAME_TITLE}>{title}</div>
          {actions}
          {onClose && <FrameClose label={closeLabel ?? ''} onClick={onClose} />}
        </div>
      )}
      <div className={bodyClassName}>{children}</div>
    </div>
  );
}
