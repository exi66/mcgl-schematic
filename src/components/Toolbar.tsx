import {
  ChevronUp,
  Footprints,
  Keyboard,
  Layers,
  Map,
  Maximize,
  Minimize,
  Palette,
  PencilRuler,
  Rotate3d,
  Ruler,
} from 'lucide-react';
import { type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { cn } from '@/lib/utils';
import { type TexturePackMeta } from '@/lib/texturepacks';
import { Button } from '@/components/ui/button';

import { Popover, PopoverContent, PopoverTrigger } from '@/components/ui/popover';
import { ScrollArea } from '@/components/ui/scroll-area';

import { Toggle } from '@/components/ui/toggle';
import { ToggleGroup, ToggleGroupItem } from '@/components/ui/toggle-group';
import type { DisplayState, NavMode } from '../render/viewer';
import { Frame } from './Frame';
import { Tip } from './Tip';
import { DisplayMenu } from './DisplayMenu';

/** Tooltip text with the hotkey. */
const tipText = (label: string, hotkey?: string) => (
  <span>
    {label}
    {hotkey && <span className="ml-1.5 opacity-60">{hotkey}</span>}
  </span>
);

const Sep = () => <span className="mx-1 h-6 w-px bg-border" />;

/** Compact toolbar sizing on top of the shadcn defaults. */
const toolClass =
  'h-9 min-w-9 px-2.5 aria-pressed:bg-primary aria-pressed:text-primary-foreground [&_svg:not([class*=size-])]:size-4';

/** Labels: toolbar.modes.<value>.label / .short in the messages. */
const NAV_MODES: { value: NavMode; hotkey: string; icon: ReactNode }[] = [
  { value: 'orbit', hotkey: '1', icon: <Rotate3d /> },
  { value: 'plan', hotkey: '2', icon: <Map /> },
  { value: 'explore', hotkey: '3', icon: <Footprints /> },
];

export function Toolbar({
  navMode,
  onNavMode,
  slice,
  onSlice,
  measure,
  onMeasure,
  editor,
  onEditor,
  display,
  onDisplay,
  onReset,
  showFps,
  onShowFps,
  hoverTips,
  onHoverTips,
  onHelp,
  fullscreen,
  onFullscreen,
  texturePacks,
  activePackId,
  onSelectPack,
  onUploadPack,
  onDeletePack,
}: {
  navMode: NavMode;
  onNavMode: (m: NavMode) => void;
  slice: boolean;
  onSlice: () => void;
  measure: boolean;
  onMeasure: () => void;
  /** The editor mode is on. */
  editor: boolean;
  onEditor: () => void;
  display: DisplayState;
  onDisplay: (d: DisplayState) => void;
  onReset: () => void;
  showFps: boolean;
  onShowFps: (v: boolean) => void;
  hoverTips: boolean;
  onHoverTips: (v: boolean) => void;
  onHelp: () => void;
  fullscreen: boolean;
  onFullscreen: () => void;
  texturePacks: TexturePackMeta[];
  activePackId: string | null;
  onSelectPack: (id: string | null) => void;
  onUploadPack: (file: File) => void;
  onDeletePack: (id: string) => void;
  /** Plugins that have a window: one toolbar button each. */
  /** The plugin whose window is open. */
}) {
  const { t } = useTranslation();
  return (
    <Frame className="pointer-events-auto max-w-full overflow-x-auto" bodyClassName="flex items-center p-1">
      <ToolbarModes navMode={navMode} onNavMode={onNavMode} />
      <Sep />
      <Tip content={tipText(t('toolbar.slice'), 'L')}>
        <Toggle aria-label={t('toolbar.slice')} pressed={slice} onPressedChange={() => onSlice()} className={toolClass}>
          <Layers />
        </Toggle>
      </Tip>
      <Tip content={tipText(t('toolbar.measureTip'), '⇧ drag')}>
        <Toggle
          aria-label={t('toolbar.measure')}
          pressed={measure}
          onPressedChange={() => onMeasure()}
          className={toolClass}
        >
          <Ruler />
        </Toggle>
      </Tip>
      <Tip content={tipText(t('toolbar.editorTip'))}>
        <Toggle
          aria-label={t('toolbar.editor')}
          pressed={editor}
          onPressedChange={() => onEditor()}
          className={cn(toolClass, 'max-sm:hidden pointer-coarse:hidden')}
        >
          <PencilRuler />
        </Toggle>
      </Tip>
      <Popover>
        <Tip content={t('toolbar.display')}>
          <PopoverTrigger
            render={
              <Button variant="ghost" aria-label={t('toolbar.display')} className={cn(toolClass, 'gap-0.5 px-2')} />
            }
          >
            <Palette />
            <ChevronUp className="size-3! opacity-60" />
          </PopoverTrigger>
        </Tip>
        <PopoverContent side="top" sideOffset={8} className="w-max gap-0 p-0">
          {/* Scrolls only when the menu does not fit on the screen. */}
          <ScrollArea className="max-h-[calc(var(--available-height)-2px)] *:data-[slot=scroll-area-viewport]:max-h-[inherit]">
            <div className="p-2">
              <DisplayMenu
                display={display}
                onDisplay={onDisplay}
                onReset={onReset}
                showFps={showFps}
                onShowFps={onShowFps}
                hoverTips={hoverTips}
                onHoverTips={onHoverTips}
                texturePacks={texturePacks}
                activePackId={activePackId}
                onSelectPack={onSelectPack}
                onUploadPack={onUploadPack}
                onDeletePack={onDeletePack}
              />
            </div>
          </ScrollArea>
        </PopoverContent>
      </Popover>
      <Sep />
      <Tip content={tipText(t('toolbar.hotkeys'), '?')}>
        <Button
          variant="ghost"
          aria-label={t('toolbar.hotkeys')}
          onClick={onHelp}
          className={cn(toolClass, 'max-sm:hidden pointer-coarse:hidden')}
        >
          <Keyboard />
        </Button>
      </Tip>
      <Tip content={tipText(fullscreen ? t('toolbar.exitFullscreen') : t('toolbar.fullscreen'), 'F')}>
        <Button variant="ghost" aria-label={t('toolbar.fullscreen')} onClick={onFullscreen} className={toolClass}>
          {fullscreen ? <Minimize /> : <Maximize />}
        </Button>
      </Tip>
    </Frame>
  );
}

/** Orbit / plan / explore: one of three (shadcn ToggleGroup). */
function ToolbarModes({ navMode, onNavMode }: { navMode: NavMode; onNavMode: (m: NavMode) => void }) {
  const { t } = useTranslation();
  return (
    <ToggleGroup
      value={[navMode]}
      onValueChange={(v) => {
        const mode = v[0] as NavMode | undefined;
        if (mode) onNavMode(mode);
      }}
    >
      {NAV_MODES.map((m) => (
        <Tip key={m.value} content={tipText(t(`toolbar.modes.${m.value}.label`), m.hotkey)}>
          <ToggleGroupItem
            value={m.value}
            aria-label={t(`toolbar.modes.${m.value}.label`)}
            className={cn(
              toolClass,
              'aria-pressed:bg-primary aria-pressed:text-primary-foreground',
              m.value === 'explore' && 'max-sm:hidden pointer-coarse:hidden',
            )}
          >
            {m.icon} <span className="hidden lg:inline">{t(`toolbar.modes.${m.value}.short`)}</span>
          </ToggleGroupItem>
        </Tip>
      ))}
    </ToggleGroup>
  );
}
