import { GripHorizontal } from 'lucide-react';
import { type ReactNode, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { ScrollArea } from '@/components/ui/scroll-area';
import type { PluginWindowOptions } from '../plugins';
import { Frame } from './Frame';

/** Where each window was left, so that it opens in the same place again (until the page is reloaded). */
const positions = new Map<string, { x: number; y: number }>();

/**
 * A plugin's window: floats over the viewport (its positioned parent), is dragged by the title bar and stays
 * inside the parent.
 */
export function PluginWindow({
  id,
  title,
  onClose,
  options,
  children,
}: {
  /** The plugin's id: the window is remembered by it. */
  id: string;
  title: string;
  options?: PluginWindowOptions;
  onClose: () => void;
  children: ReactNode;
}) {
  const { t } = useTranslation();
  const ref = useRef<HTMLDivElement>(null);
  const [pos, setPos] = useState(() => positions.get(id) ?? { x: options?.x ?? 12, y: options?.y ?? 12 });
  const grab = useRef<{ dx: number; dy: number } | null>(null);

  const onDown = (e: React.PointerEvent) => {
    if (e.button !== 0 || (e.target as HTMLElement).closest('button')) return;
    grab.current = { dx: e.clientX - pos.x, dy: e.clientY - pos.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };
  const onMove = (e: React.PointerEvent) => {
    const g = grab.current;
    const box = ref.current;
    const parent = box?.offsetParent as HTMLElement | null;
    if (!g || !box || !parent) return;
    setPos({
      x: Math.max(0, Math.min(parent.clientWidth - box.offsetWidth, e.clientX - g.dx)),
      y: Math.max(0, Math.min(parent.clientHeight - box.offsetHeight, e.clientY - g.dy)),
    });
  };
  const onUp = () => {
    grab.current = null;
    positions.set(id, pos);
  };

  return (
    <Frame
      ref={ref}
      title={title}
      actions={<GripHorizontal className="size-3.5 text-muted-foreground max-sm:hidden" />}
      onClose={onClose}
      closeLabel={t('plugins.close')}
      headerProps={{
        className: 'cursor-move max-sm:cursor-default',
        style: { touchAction: 'none' },
        title: t('plugins.move'),
        onPointerDown: onDown,
        onPointerMove: onMove,
        onPointerUp: onUp,
        onPointerCancel: onUp,
      }}
      className="absolute z-20 max-h-[calc(100%-24px)] max-w-[calc(100%-24px)] max-sm:fixed max-sm:inset-2! max-sm:max-h-none max-sm:w-auto! max-sm:max-w-none"
      style={{ left: pos.x, top: pos.y, width: options?.width ?? 320 }}
      bodyClassName="min-h-0 flex-1"
    >
      <ScrollArea className="max-h-[calc(100dvh-8rem)] min-h-0 *:data-[slot=scroll-area-viewport]:max-h-[inherit] max-sm:max-h-[calc(100dvh-4rem)]">
        {children}
      </ScrollArea>
    </Frame>
  );
}
