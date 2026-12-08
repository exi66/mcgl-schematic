import { Fragment } from 'react';
import type { NbtCompound, NbtValue } from '../schematic/nbt';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { blockDef, blockDescription, blockName } from '../blocks/pool';
import type { Cell } from '../render/overlays';
import { blockIndex, type Schematic } from '../schematic/schematic';
import { BlockIcon } from './BlockIcon';
import { Frame } from './Frame';
import { Button } from '@/components/ui/button';
import { Kbd } from '@/components/ui/kbd';

// The small cards the viewport draws over the scene: the block under the cursor, the selected block, the measured box,
// and the hint of the explore mode.

/** An action for the selected block, offered by a plugin (shown in the block card). */
export interface CardAction {
  key: string;
  label: string;
  icon?: ReactNode;
  run: () => void;
}

export interface BlockAt extends Cell {
  id: number;
  meta: number;
  /** The cell's tile entity record. */
  record?: NbtCompound;
}

/** A value of a record as one line: items as "id:damage × count" with the block's name when the item is a block. */
function recordValue(v: NbtValue): string {
  if (Array.isArray(v)) return v.map(recordValue).join(', ');
  if (ArrayBuffer.isView(v)) return Array.from(v as Int8Array).join(' ');
  if (typeof v !== 'object') return String(v);
  const { id, Damage: damage, Count: count } = v;
  if (typeof id !== 'number') return JSON.stringify(v);
  const meta = typeof damage === 'number' ? damage : 0;
  const name = blockDef(id) ? ` ${blockName(id, meta)}` : '';
  return `${id}:${meta}${typeof count === 'number' && count > 1 ? ` × ${count}` : ''}${name}`;
}

/** What the record holds, without its address. Keys and values are the file's own. */
function RecordRows({ record }: { record: NbtCompound }) {
  const rows = Object.entries(record).filter(([k]) => !['id', 'x', 'y', 'z'].includes(k));
  return (
    <dl className="mt-2 grid grid-cols-[auto_1fr] gap-x-2 border-t pt-2 leading-5">
      {rows.map(([k, v]) => (
        <Fragment key={k}>
          <dt className="text-muted-foreground">{k}</dt>
          <dd className="min-w-0 break-words select-text">{recordValue(v)}</dd>
        </Fragment>
      ))}
    </dl>
  );
}

/** Controls hint shown in place of the toolbar while the explore mode holds the mouse (as in shulkr). */
export function ExploreHint({ flying }: { flying: boolean }) {
  const { t } = useTranslation();
  /** Keys of a hint (one key cap each) and what they do. */
  const rows: { keys: string[]; label: string }[] = [
    { keys: ['W', 'A', 'S', 'D'], label: flying ? t('explore.fly') : t('explore.walk') },
    { keys: [t('explore.mouse')], label: t('explore.look') },
    { keys: ['Space'], label: flying ? t('explore.up') : t('explore.jump') },
    { keys: ['⇧'], label: flying ? t('explore.down') : t('explore.sneak') },
    { keys: ['Space', 'Space'], label: flying ? t('explore.land') : t('explore.takeOff') },
    { keys: ['W', 'W'], label: t('explore.sprint') },
    ...(flying ? [{ keys: [t('explore.wheel')], label: t('explore.flySpeed') }] : []),
    { keys: ['Esc'], label: t('explore.releaseMouse') },
  ];
  return (
    <Frame
      className="pointer-events-none absolute bottom-3 left-1/2 z-20 max-w-[calc(100%-24px)] -translate-x-1/2"
      bodyClassName="px-4 py-2.5 text-xs"
    >
      <ul className="flex flex-wrap items-center justify-center gap-x-3.5 gap-y-1.5 lg:flex-nowrap lg:whitespace-nowrap">
        {rows.map(({ keys, label }) => (
          <li key={label} className="flex items-center gap-1.5">
            <span className="flex gap-0.5">
              {keys.map((k, i) => (
                <Kbd key={i}>{k}</Kbd>
              ))}
            </span>
            <span className="text-muted-foreground">{label}</span>
          </li>
        ))}
      </ul>
    </Frame>
  );
}

/** `below`: the explore status line sits in the top-left corner, so the card goes under it. */
export function MeasureCard({
  a,
  b,
  schematic,
  onClose,
  below,
  extra,
}: {
  a: Cell;
  b: Cell;
  schematic: Schematic;
  onClose: () => void;
  below: boolean;
  extra: ReactNode[];
}) {
  const { t, i18n } = useTranslation();
  const x0 = Math.min(a.x, b.x),
    x1 = Math.max(a.x, b.x);
  const y0 = Math.min(a.y, b.y),
    y1 = Math.max(a.y, b.y);
  const z0 = Math.min(a.z, b.z),
    z1 = Math.max(a.z, b.z);
  const w = x1 - x0 + 1,
    h = y1 - y0 + 1,
    l = z1 - z0 + 1;
  let inside = 0;
  for (let y = y0; y <= y1; y++)
    for (let z = z0; z <= z1; z++)
      for (let x = x0; x <= x1; x++) if (schematic.blocks[blockIndex(schematic, x, y, z)] !== 0) inside++;
  const fmt = new Intl.NumberFormat(i18n.language);
  return (
    <Frame
      title={`${w} × ${h} × ${l}`}
      onClose={onClose}
      closeLabel={t('measure.close')}
      className={`absolute left-3 z-10 w-56 max-sm:top-auto max-sm:bottom-16 max-sm:w-[calc(100%-1.5rem)] ${below ? 'top-12' : 'top-3'}`}
      bodyClassName="p-3 text-sm"
    >
      <div className="text-xs text-muted-foreground">
        {t('measure.cells', { count: w * h * l, formatted: fmt.format(w * h * l) })}
      </div>
      <div className="mt-3 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        {t('measure.blocksInside')}
      </div>
      <div className="mt-0.5">{fmt.format(inside)}</div>
      <div className="mt-2 text-[10px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
        {t('measure.range')}
      </div>
      <div className="mt-0.5 text-xs">
        {x0} {y0} {z0} → {x1} {y1} {z1}
      </div>
      {extra.length > 0 && <div className="mt-2 space-y-2 border-t pt-2 empty:hidden">{extra}</div>}
    </Frame>
  );
}

export function hoverStyle(h: { px: number; py: number }): React.CSSProperties {
  const left = Math.min(h.px + 16, (typeof window !== 'undefined' ? window.innerWidth : 1e4) - 320);
  return { position: 'absolute', left: Math.max(8, left), top: h.py + 16 };
}

export function HoverCard({ block, style }: { block: BlockAt; style?: React.CSSProperties }) {
  const { t } = useTranslation();
  return (
    <Frame
      className="pointer-events-none z-10 max-w-72"
      style={style}
      bodyClassName="flex items-center gap-2.5 px-3 py-2 text-xs"
    >
      <BlockIcon id={block.id} meta={block.meta} size={32} />
      <div className="min-w-0 flex-1">
        <div className="text-sm leading-5 font-medium">{blockName(block.id, block.meta)}</div>
        <div className="leading-5 text-muted-foreground tabular-nums">
          ID: {block.id}:{block.meta}
        </div>
        <div className="leading-5 text-muted-foreground tabular-nums">
          {t('block.position', { x: block.x, y: block.y, z: block.z })}
        </div>
        {!blockDef(block.id) && <div className="mt-1 text-muted-foreground">{t('block.stubShort')}</div>}
      </div>
    </Frame>
  );
}

export function InfoCard({
  block,
  actions,
  extra,
  onClose,
}: {
  block: BlockAt;
  actions: CardAction[];
  extra: ReactNode[];
  onClose: () => void;
}) {
  const { t } = useTranslation();
  const desc = blockDescription(block.id, block.meta);
  return (
    <Frame
      title={blockName(block.id, block.meta)}
      onClose={onClose}
      closeLabel={t('block.deselect')}
      // plugins may make the card tall: it scrolls instead of leaving a low screen
      bodyClassName="max-h-[calc(100dvh-11rem)] overflow-y-auto p-3 text-xs"
    >
      <div className="flex items-center gap-2.5">
        <BlockIcon id={block.id} meta={block.meta} size={32} />
        <div className="min-w-0 flex-1">
          <div className="leading-5 text-muted-foreground tabular-nums">
            ID: {block.id}:{block.meta}
          </div>
          <div className="leading-5 text-muted-foreground tabular-nums">
            {t('block.position', { x: block.x, y: block.y, z: block.z })}
          </div>
        </div>
      </div>
      {desc && <div className="mt-2 leading-relaxed text-muted-foreground">{desc}</div>}
      {block.record && <RecordRows record={block.record} />}
      {!blockDef(block.id) && <div className="mt-2 text-muted-foreground">{t('block.stubLong')}</div>}
      {actions.length > 0 && (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {actions.map((a) => (
            <Button key={a.key} variant="outline" size="xs" onClick={a.run}>
              {a.icon}
              {a.label}
            </Button>
          ))}
        </div>
      )}
      {extra.length > 0 && <div className="mt-3 space-y-2 border-t pt-2 empty:hidden">{extra}</div>}
    </Frame>
  );
}
