import { cn } from '@/lib/utils';
import { Spinner } from '@/components/ui/spinner';
import { Frame } from './Frame';

/**
 * The one way the app says it is busy: a spinner and what is being done, in the middle of the nearest positioned
 * parent, which it covers. The spinner is a CSS transform, so it keeps turning while the scene is being built (that
 * holds the main thread).
 */
export function Loader({ label, className }: { label: string; className?: string }) {
  return (
    <div className={cn('absolute inset-0 z-30 flex items-center justify-center bg-background/80', className)}>
      <Frame bodyClassName="flex items-center gap-3 px-4 py-3 text-sm font-medium">
        <Spinner aria-hidden />
        <span role="status">{label}</span>
      </Frame>
    </div>
  );
}
