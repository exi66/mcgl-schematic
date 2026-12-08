import { FileUp, Link2, Link2Off, Wand2, X } from 'lucide-react';
import { useCallback, useDeferredValue, useEffect, useMemo, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { z } from 'zod';
import { cn } from '@/lib/utils';
import { Tip } from '@/components/Tip';
import {
  Attachment,
  AttachmentAction,
  AttachmentActions,
  AttachmentContent,
  AttachmentDescription,
  AttachmentMedia,
  AttachmentTitle,
} from '@/components/ui/attachment';
import { Button } from '@/components/ui/button';
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import { Slider } from '@/components/ui/slider';
import { Toggle } from '@/components/ui/toggle';
import { canPickFile, pickImageFile } from '../../sdk';
import type { PluginWindowProps } from '../../api';
import { Field, NumberField, usePluginSettings } from '../../sdk';
import { buildSchematic } from '../core/build';
import {
  DITHERS,
  DITHER_GROUPS,
  EMPTY_CELL,
  MATCHINGS,
  PaletteSet,
  convert,
  previewPixels,
  type ConvertOptions,
} from '../core/convert';
import { PalettePicker } from './PalettePicker';
import { blockKey, paletteColors, type PaletteBlock, type PaletteColor } from '../core/color/palette';
import { MAX_MAP_SIDE, defaultSize, loadPicture, releasePicture, resample } from '../core/picture';
import { anyBlock, applyPreset, defaultBlock, type PresetId } from '../core/color/presets';
import { getSession, setSession, useSession } from '../core/session';

// The mapart window: a picture goes in, the map comes out as the minimap of the game would show it, live; a button
// makes the schematic of it.

const SETTINGS = z.object({
  // A value that is gone (matching by lightness) must not reset the other settings.
  matching: z.enum(MATCHINGS).catch('nearest'),
  dither: z.enum(DITHERS),
  strength: z.number().int().min(0).max(100).catch(100),
  maxColors: z.number().int().min(0),
  /** Colours switched on or off by hand (key → on); the others follow the default preset. */
  colors: z.record(z.string(), z.boolean()),
  /** The block picked for a colour (key → "id:meta"); the others use the default block of the colour. */
  blocks: z.record(z.string(), z.string()),
});
type Settings = z.infer<typeof SETTINGS>;

const DEFAULT_SETTINGS: Settings = {
  matching: 'nearest',
  dither: 'none',
  strength: 100,
  maxColors: 0,
  colors: {},
  blocks: {},
};

/** Preview width in px; a smaller map is drawn at the largest whole number of pixels per block that fits. */
const PREVIEW_WIDTH = 440;

export function MapartWindow({ host }: PluginWindowProps) {
  const { t, i18n } = useTranslation();
  const [settings, setSettings] = usePluginSettings('mapart', DEFAULT_SETTINGS, SETTINGS);
  const patch = useCallback((p: Partial<Settings>) => setSettings((s) => ({ ...s, ...p })), [setSettings]);
  // The picture and the size outlive the window: closing and opening it again brings them back.
  const { picture, size, keepAspect } = useSession();
  const [error, setError] = useState<string | null>(null);
  const [dragOver, setDragOver] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const canvas = useRef<HTMLCanvasElement>(null);

  const load = useCallback(
    async (file: Blob & { name?: string }) => {
      setError(null);
      try {
        const next = await loadPicture(file);
        const old = getSession().picture;
        if (old) releasePicture(old);
        setSession({ picture: next, size: defaultSize(next.bitmap) });
      } catch {
        setError(t('mapart.notAnImage'));
      }
    },
    [t],
  );

  /** The file picker of the app (remembers the folder where the browser can), else the plain file input. */
  const pick = () => {
    if (!canPickFile()) fileInput.current?.click();
    else
      pickImageFile().then(
        (f) => f && void load(f),
        (e: Error) => setError(e.message),
      );
  };

  // Ctrl+V with an image in the clipboard.
  useEffect(() => {
    const onPaste = (e: ClipboardEvent) => {
      const file = [...(e.clipboardData?.files ?? [])].find((f) => f.type.startsWith('image/'));
      if (!file) return;
      e.preventDefault();
      void load(file);
    };
    document.addEventListener('paste', onPaste);
    return () => document.removeEventListener('paste', onPaste);
  }, [load]);

  // The palette.
  const colors = useMemo(() => paletteColors(), []);
  const isOn = useCallback(
    (c: PaletteColor) => settings.colors[c.key] ?? defaultBlock(c) !== undefined,
    [settings.colors],
  );
  const blockOf = useCallback(
    (c: PaletteColor): PaletteBlock =>
      c.blocks.find((b) => blockKey(b) === settings.blocks[c.key]) ?? defaultBlock(c) ?? anyBlock(c),
    [settings.blocks],
  );
  const enabled = useMemo(() => colors.filter(isOn), [colors, isOn]);

  // What is converted follows the controls with a delay, so that typing a number stays smooth.
  const options: ConvertOptions = useMemo(
    () => ({
      matching: settings.matching,
      dither: settings.dither,
      strength: settings.strength,
      maxColors: settings.maxColors,
    }),
    [settings.matching, settings.dither, settings.strength, settings.maxColors],
  );
  const job = useDeferredValue({ picture, size, options, enabled });
  const set = useMemo(() => new PaletteSet(job.enabled.map((c) => c.rgb)), [job.enabled]);
  const pixels = useMemo(
    () => (job.picture ? resample(job.picture.bitmap, job.size.width, job.size.height) : null),
    [job.picture, job.size.width, job.size.height],
  );
  const result = useMemo(
    () => (pixels ? convert(pixels, job.size.width, job.size.height, set, job.options) : null),
    [pixels, job.size.width, job.size.height, set, job.options],
  );

  useEffect(() => {
    const c = canvas.current;
    const ctx = c?.getContext('2d');
    if (!c || !ctx || !result) return;
    c.width = result.width;
    c.height = result.height;
    ctx.putImageData(new ImageData(previewPixels(result), result.width, result.height), 0, 0);
  }, [result]);

  const usage = useMemo(() => {
    const counts = new Map<string, number>();
    if (!result) return counts;
    for (const cell of result.cells) {
      if (cell === EMPTY_CELL) continue;
      const key = job.enabled[result.entries[cell].color].key;
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
    return counts;
  }, [result, job.enabled]);

  const generate = () => {
    if (!result || !picture) return;
    const built = buildSchematic(result, (color) => blockOf(job.enabled[color]));
    host.openSchematic(built.schematic, `${picture.name}.schematic`);
  };

  const setWidth = (width: number) => {
    if (!picture) return;
    const height = keepAspect
      ? Math.min(MAX_MAP_SIDE, Math.max(1, Math.round((width * picture.bitmap.height) / picture.bitmap.width)))
      : size.height;
    setSession({ size: { width, height } });
  };
  const setHeight = (height: number) => {
    if (!picture) return;
    const width = keepAspect
      ? Math.min(MAX_MAP_SIDE, Math.max(1, Math.round((height * picture.bitmap.width) / picture.bitmap.height)))
      : size.width;
    setSession({ size: { width, height } });
  };

  const fmt = new Intl.NumberFormat(i18n.language);
  const scale = result ? Math.max(1, Math.floor(PREVIEW_WIDTH / Math.max(result.width, result.height))) : 1;
  const blockTypes = useMemo(() => {
    const kinds = new Set<string>();
    for (const key of usage.keys()) {
      const c = colors.find((x) => x.key === key);
      if (c) kinds.add(blockKey(blockOf(c)));
    }
    return kinds.size;
  }, [usage, colors, blockOf]);

  const previewBox = !picture ? (
    <button
      type="button"
      onClick={pick}
      className={cn(
        'flex w-full flex-col items-center gap-2 border-2 border-dashed px-4 py-8 text-center transition-colors',
        dragOver ? 'border-primary bg-primary/10' : 'hover:border-foreground/30 hover:bg-muted/50',
      )}
    >
      <FileUp className="size-7 text-muted-foreground" />
      <span className="text-sm font-medium">{t('mapart.drop')}</span>
      <span className="text-xs text-muted-foreground">{t('mapart.dropHint')}</span>
    </button>
  ) : (
    <div className="space-y-2">
      <div className={cn('flex justify-center bg-black/80 p-1.5', dragOver && 'outline-2 outline-primary')}>
        <canvas
          ref={canvas}
          className="max-w-full"
          style={{
            imageRendering: 'pixelated',
            width: result ? result.width * scale : undefined,
            aspectRatio: result ? `${result.width} / ${result.height}` : undefined,
            height: 'auto',
            maxHeight: '60vh',
            objectFit: 'contain',
          }}
        />
      </div>
      <Attachment className="w-full">
        <AttachmentMedia variant="image">
          <img src={picture.url} alt="" />
        </AttachmentMedia>
        <AttachmentContent>
          <AttachmentTitle>{picture.name}</AttachmentTitle>
          <AttachmentDescription>
            {picture.bitmap.width} × {picture.bitmap.height}
          </AttachmentDescription>
        </AttachmentContent>
        <AttachmentActions>
          <AttachmentAction onClick={pick} aria-label={t('mapart.change')} title={t('mapart.change')}>
            <FileUp />
          </AttachmentAction>
          <AttachmentAction
            onClick={() => {
              releasePicture(picture);
              setSession({ picture: null });
            }}
            aria-label={t('mapart.remove')}
            title={t('mapart.remove')}
          >
            <X />
          </AttachmentAction>
        </AttachmentActions>
      </Attachment>
    </div>
  );

  return (
    <div
      className="grid gap-4 p-3 text-xs md:grid-cols-[minmax(0,1fr)_minmax(0,21rem)]"
      onDragOver={(e) => {
        // An image dropped here is a picture (the app leaves drops alone while a plugin window is open).
        e.preventDefault();
        setDragOver(true);
      }}
      onDragLeave={() => setDragOver(false)}
      onDrop={(e) => {
        e.preventDefault();
        setDragOver(false);
        const file = e.dataTransfer.files[0];
        if (file) void load(file);
      }}
    >
      <input
        ref={fileInput}
        type="file"
        accept="image/*"
        className="hidden"
        onChange={(e) => {
          const f = e.target.files?.[0];
          e.target.value = '';
          if (f) void load(f);
        }}
      />

      {/* The picture, the result and the button stay in view while the settings are scrolled. */}
      <div className="min-w-0 space-y-3 md:sticky md:top-0 md:self-start">
        {error && <div className="border border-destructive/30 bg-destructive/10 p-2 text-destructive">{error}</div>}
        {previewBox}
        {picture && (
          <div className="space-y-2">
            {result ? (
              <div className="text-muted-foreground tabular-nums">
                {t('mapart.stats', {
                  colors: result.colorsUsed,
                  types: blockTypes,
                  width: result.width,
                  length: result.height,
                  blocks: fmt.format(result.blocks),
                })}
              </div>
            ) : (
              <div className="text-destructive">{t('mapart.noColors')}</div>
            )}
            {result && result.blocks === 0 && <div className="text-destructive">{t('mapart.allTransparent')}</div>}
            <Button className="w-full" onClick={generate} disabled={!result || result.blocks === 0}>
              <Wand2 /> {t('mapart.generate')}
            </Button>
          </div>
        )}
      </div>

      <div className="min-w-0 space-y-4">
        {picture && (
          <>
            <Field label={t('mapart.size')}>
              <div className="flex items-center gap-2">
                <NumberField
                  value={size.width}
                  min={1}
                  max={MAX_MAP_SIDE}
                  onChange={setWidth}
                  label={t('mapart.width')}
                />
                <span className="text-muted-foreground">×</span>
                <NumberField
                  value={size.height}
                  min={1}
                  max={MAX_MAP_SIDE}
                  onChange={setHeight}
                  label={t('mapart.heightPx')}
                />
                <Tip content={t('mapart.keepAspect')}>
                  <Toggle
                    pressed={keepAspect}
                    onPressedChange={(keepAspect) => setSession({ keepAspect })}
                    aria-label={t('mapart.keepAspect')}
                    className="size-8 min-w-8 px-0 aria-pressed:bg-primary aria-pressed:text-primary-foreground"
                  >
                    {keepAspect ? <Link2 /> : <Link2Off />}
                  </Toggle>
                </Tip>
              </div>
            </Field>

            <Field label={t('mapart.matching.label')}>
              <Select
                value={settings.matching}
                items={MATCHINGS.map((value) => ({ value, label: t(`mapart.matching.${value}`) }))}
                onValueChange={(matching) => matching && patch({ matching })}
              >
                <SelectTrigger size="sm" className="w-full text-xs" aria-label={t('mapart.matching.label')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false}>
                  {MATCHINGS.map((value) => (
                    <SelectItem key={value} value={value} className="text-xs">
                      {t(`mapart.matching.${value}`)}
                    </SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            <Field label={t('mapart.dither.label')}>
              <Select
                value={settings.dither}
                items={DITHERS.map((value) => ({ value, label: t(`mapart.dither.${value}`) }))}
                onValueChange={(dither) => dither && patch({ dither })}
              >
                <SelectTrigger size="sm" className="w-full text-xs" aria-label={t('mapart.dither.label')}>
                  <SelectValue />
                </SelectTrigger>
                <SelectContent alignItemWithTrigger={false} align="end" className="w-auto min-w-(--anchor-width)">
                  <SelectItem value="none" className="text-xs">
                    {t('mapart.dither.none')}
                  </SelectItem>
                  {(['gimp', 'diffusion', 'pattern'] as const).map((group) => (
                    <SelectGroup key={group} className="p-0">
                      <SelectLabel>{t(`mapart.ditherGroups.${group}`)}</SelectLabel>
                      {DITHER_GROUPS[group].map((value) => (
                        <SelectItem key={value} value={value} className="text-xs">
                          {t(`mapart.dither.${value}`)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ))}
                </SelectContent>
              </Select>
            </Field>

            {settings.dither !== 'none' && (
              <Field label={`${t('mapart.strength')}: ${settings.strength}%`}>
                <Slider
                  min={0}
                  max={100}
                  step={5}
                  value={settings.strength}
                  onValueChange={(v) => patch({ strength: Array.isArray(v) ? v[0] : (v as number) })}
                  aria-label={t('mapart.strength')}
                  className="py-2"
                />
              </Field>
            )}

            <Field label={t('mapart.maxColors')}>
              <NumberField
                value={settings.maxColors >= enabled.length ? 0 : settings.maxColors}
                min={1}
                max={Math.max(1, enabled.length)}
                onChange={(maxColors) => patch({ maxColors })}
                label={t('mapart.maxColors')}
                placeholder={t('mapart.allColors')}
              />
            </Field>
          </>
        )}

        <Field label={t('mapart.palette')}>
          <PalettePicker
            colors={colors}
            enabled={isOn}
            chosen={blockOf}
            usage={usage}
            onToggle={(c, on) => patch({ colors: { ...settings.colors, [c.key]: on } })}
            onChoose={(c, b) => patch({ blocks: { ...settings.blocks, [c.key]: blockKey(b) } })}
            onAll={(on) => patch({ colors: Object.fromEntries(colors.map((c) => [c.key, on])) })}
            onPreset={(id: PresetId) => patch(applyPreset(id, colors))}
          />
        </Field>
      </div>
    </div>
  );
}
