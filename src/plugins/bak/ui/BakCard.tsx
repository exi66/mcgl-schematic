// What the plugin adds to the block card: the rings of a terminal, the player of a particle source.

import {
  ChevronFirst,
  ChevronLast,
  CircleAlert,
  FastForward,
  LoaderCircle,
  Pause,
  Play,
  Rewind,
  Square,
} from 'lucide-react';
import { useEffect, type ComponentProps, type KeyboardEvent, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { Tip } from '@/components/Tip';
import { Alert, AlertDescription } from '@/components/ui/alert';
import { Button } from '@/components/ui/button';
import { Slider } from '@/components/ui/slider';
import type { BlockInfoSlotProps } from '../../api';
import { Field, NumberField, Segmented } from '../../sdk';
import type { Cell, Launch } from '../core/api';
import { consent } from '../core/consent';
import * as player from '../core/player';
import { cellKey, DEFAULT_RINGS, MAX_RINGS, SOURCE_ID, TERMINAL_ID, tileRings } from '../core/rings';

export function BakCard({ host, block }: BlockInfoSlotProps) {
  const { enabled } = consent.use();
  const kind = enabled && block.meta === 0 ? block.id : 0;
  const relevant = kind === TERMINAL_ID || kind === SOURCE_ID;
  useEffect(() => {
    if (relevant) player.attach(host);
  }, [host, relevant]);
  if (kind === TERMINAL_ID) return <Rings host={host} terminal={block} />;
  if (kind === SOURCE_ID) return <Player source={block} />;
  return null;
}

function Rings({ host, terminal }: { host: BlockInfoSlotProps['host']; terminal: Cell }) {
  const { t } = useTranslation();
  const state = player.session.use();
  const key = cellKey(terminal);
  const own = state.schematic === host.schematic ? state.rings.get(key) : undefined;
  const rings = own ?? tileRings(host.schematic).get(key) ?? DEFAULT_RINGS;
  return (
    <Field label={t('bak.rings')}>
      <NumberField
        key={key}
        value={rings}
        min={0}
        max={MAX_RINGS}
        label={t('bak.rings')}
        // the whole width, no up / down arrows of the browser
        className="w-full [appearance:textfield] text-left [&::-webkit-inner-spin-button]:appearance-none [&::-webkit-outer-spin-button]:appearance-none"
        onChange={(v) => player.setRings(terminal, v)}
      />
    </Field>
  );
}

function Control({
  label,
  children,
  ...props
}: ComponentProps<typeof Button> & { label: string; children: ReactNode }) {
  return (
    <Tip content={label}>
      <Button variant="outline" size="icon" className="size-8 touch-none" aria-label={label} {...props}>
        {children}
      </Button>
    </Tip>
  );
}

/** A rewind button works while it is held, with the pointer or the keyboard. */
const held = (direction: -1 | 1) => ({
  onPointerDown: () => player.holdStart(direction),
  onPointerUp: player.holdEnd,
  onPointerLeave: player.holdEnd,
  onPointerCancel: player.holdEnd,
  onKeyDown: (e: KeyboardEvent) => {
    if ((e.key === 'Enter' || e.key === ' ') && !e.repeat) player.holdStart(direction);
  },
  onKeyUp: player.holdEnd,
  onBlur: player.holdEnd,
});

function Player({ source }: { source: Cell }) {
  const { t } = useTranslation();
  const run = player.runOf(player.session.use(), source);
  const at = run && player.position(run);
  const launch = run?.launches[run.selected];
  const loading = run?.status === 'loading';

  return (
    <Field label={t('bak.particle')}>
      <div className="space-y-2">
        <div className="flex gap-1">
          <Control label={t('bak.toStart')} disabled={!at} onClick={player.toStart}>
            <ChevronFirst />
          </Control>
          <Control label={t('bak.back')} disabled={!at} {...held(-1)}>
            <Rewind />
          </Control>
          {/* waiting shows on the button itself: nothing below it moves (a click while loading does nothing) */}
          <Control
            label={loading ? t('bak.loading') : run?.playing ? t('bak.pause') : t('bak.play')}
            aria-busy={loading}
            onClick={() => player.toggle(source)}
          >
            {loading ? <LoaderCircle className="animate-spin" /> : run?.playing ? <Pause /> : <Play />}
          </Control>
          <Control label={t('bak.stop')} disabled={!run} onClick={player.stop}>
            <Square />
          </Control>
          <Control label={t('bak.forward')} disabled={!at} {...held(1)}>
            <FastForward />
          </Control>
          <Control label={t('bak.toEnd')} onClick={() => player.toEnd(source)}>
            <ChevronLast />
          </Control>
        </div>
        <Slider
          min={0}
          max={1000}
          step={1}
          disabled={!at}
          value={[Math.round((at?.progress ?? 0) * 1000)]}
          onValueChange={(v) => player.seek((Array.isArray(v) ? v[0] : v) / 1000)}
          aria-label={t('bak.position')}
        />
        {run?.status === 'error' && run.error && <Failure>{t(`bak.error.${run.error}`)}</Failure>}
        {run?.status === 'ready' && !launch && <Failure>{t('bak.noTerminal')}</Failure>}
        {run && run.launches.length > 1 && (
          <div className="space-y-1">
            <div className="text-muted-foreground">{t('bak.terminal')}</div>
            <Segmented
              label={t('bak.terminal')}
              value={String(run.selected)}
              options={run.launches.map((l, i) => ({ value: String(i), label: t('bak.terminalAt', l.terminal) }))}
              onChange={(v) => player.select(Number(v))}
            />
          </div>
        )}
        <Details run={run} launch={launch} at={at ?? null} />
      </div>
    </Field>
  );
}

/** Why there is no particle. */
function Failure({ children }: { children: ReactNode }) {
  return (
    <Alert variant="destructive" className="px-3 py-2">
      <CircleAlert />
      <AlertDescription className="text-xs">{children}</AlertDescription>
    </Alert>
  );
}

type Row = [label: string, value: ReactNode];

/** The launch as properties in three groups, always all there: what is not known (yet) is a dash. */
function Details({
  run,
  launch,
  at,
}: {
  run: player.Run | null;
  launch: Launch | undefined;
  at: ReturnType<typeof player.position>;
}) {
  const { t, i18n } = useTranslation();
  const reason = launch?.reason;
  const refusal =
    reason === 'assembly' || reason === 'no_source' || reason === 'not_a_source' || reason === 'no_iron'
      ? reason
      : null;
  const death =
    reason === 'deadEnd' || reason === 'rotate' || reason === 'timeout' || reason === 'negativeSpeed' ? reason : null;
  // the outcome shows when the particle gets there
  const end = at?.finished && launch && launch.status !== 'not_launched' ? launch : null;
  const won = end?.status === 'reaction' ? end : null;
  const percent = new Intl.NumberFormat(i18n.language, { style: 'percent', maximumFractionDigits: 1 });
  const none = <span className="text-muted-foreground">—</span>;

  const setup: Row[] = [
    [t('bak.prop.rings'), launch?.rings ?? none],
    [t('bak.prop.uranium'), launch?.uranium ?? none],
  ];
  const particle: Row[] = [
    [t('bak.prop.tick'), at?.frame.tick ?? none],
    [t('bak.prop.speed'), at?.frame.speed.toFixed(3) ?? none],
    [t('bak.prop.laps'), at?.frame.laps ?? none],
  ];
  const outcome: Row[] = [
    [t('bak.prop.outcome'), end ? t(`bak.prop.${won ? 'reaction' : 'dead'}`) : none],
    [t('bak.prop.cell'), end?.cell ? `${end.cell.x}, ${end.cell.y}, ${end.cell.z}` : none],
    [t('bak.prop.chance'), won?.window ? percent.format(run?.chances?.[won.window] ?? 0) : none],
    [t('bak.prop.window'), won ? t(`bak.window.${won.window ?? 'none'}`) : none],
  ];
  if (end && death) outcome.push([t('bak.prop.reason'), t(`bak.death.${death}`)]);

  return (
    <>
      {refusal && launch && <Failure>{t(`bak.refusal.${refusal}`, launch.assembly)}</Failure>}
      <div className="divide-y border-y">
        {[setup, particle, outcome].map((rows) => (
          <dl key={rows[0][0]} className="space-y-0.5 py-1.5">
            {rows.map(([label, value]) => (
              <div key={label} className="flex items-baseline justify-between gap-3">
                <dt className="shrink-0 text-muted-foreground">{label}</dt>
                <dd className="text-right tabular-nums">{value}</dd>
              </div>
            ))}
          </dl>
        ))}
      </div>
    </>
  );
}
