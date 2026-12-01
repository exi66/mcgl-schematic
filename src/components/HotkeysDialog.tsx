import type { ReactNode } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import type { TFunction } from 'i18next';
import { Dialog } from '@/components/ui/dialog';
import { DialogFrame } from './DialogFrame';
import { Kbd, KbdGroup } from '@/components/ui/kbd';

type Row = [label: string, keys: ReactNode[]];

const sections = (t: TFunction): [string, Row[]][] => [
  [
    t('hotkeys.sections.view'),
    [
      [t('hotkeys.orbit'), ['1']],
      [t('hotkeys.plan'), ['2']],
      [t('hotkeys.explore'), ['3']],
      [t('hotkeys.reset'), ['R']],
      [t('hotkeys.slice'), ['L']],
      [t('hotkeys.rotate'), ['Q', 'E']],
      [t('hotkeys.ortho'), ['O']],
      [t('hotkeys.grid'), ['G']],
    ],
  ],
  [
    t('hotkeys.sections.slice'),
    [
      [t('hotkeys.nextLayer'), [']']],
      [t('hotkeys.prevLayer'), ['[']],
      [t('hotkeys.tenLayers'), ['⇧', '[', ']']],
      [t('hotkeys.isolate'), ['I']],
    ],
  ],
  [
    t('hotkeys.sections.explore'),
    [
      [t('hotkeys.move'), ['W', 'A', 'S', 'D']],
      [t('hotkeys.jump'), ['Space']],
      [t('hotkeys.flyWalk'), ['Space', 'Space']],
      [t('hotkeys.sneak'), ['⇧']],
      [t('hotkeys.sprint'), ['W', 'W']],
      [t('hotkeys.flySpeed'), [t('hotkeys.keys.wheel')]],
      [t('hotkeys.releaseMouse'), ['Esc']],
    ],
  ],
  [
    t('hotkeys.sections.panels'),
    [
      [t('hotkeys.blockList'), ['M']],
      [t('hotkeys.fullscreen'), ['F']],
      [t('hotkeys.help'), ['?']],
      [t('hotkeys.pick'), [t('hotkeys.keys.click')]],
      [t('hotkeys.measure'), ['⇧', t('hotkeys.keys.drag')]],
      [t('hotkeys.clear'), ['Esc']],
    ],
  ],
  [
    t('hotkeys.sections.editor'),
    [
      [t('hotkeys.editTools'), ['V', 'S', 'B', 'X', 'P']],
      [t('hotkeys.undo'), ['Ctrl', 'Z']],
      [t('hotkeys.redo'), ['Ctrl', 'Y']],
      [t('hotkeys.copyPaste'), ['Ctrl', 'C / X / V']],
      [t('hotkeys.selectAll'), ['Ctrl', 'A']],
      [t('hotkeys.delete'), ['Del']],
      [t('hotkeys.turn'), ['⇧', 'Q', 'E']],
      [t('hotkeys.moveSelection'), ['←', '↑', '→', '↓', 'PgUp', 'PgDn']],
      [t('hotkeys.cancelPaste'), ['Esc']],
    ],
  ],
];

export function HotkeysDialog({ open, onOpenChange }: { open: boolean; onOpenChange: (o: boolean) => void }) {
  const { t } = useTranslation();
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogFrame
        title={t('hotkeys.title')}
        description={<Trans i18nKey="hotkeys.reopen" components={{ kbd: <Kbd /> }} />}
        className="sm:max-w-190 lg:max-w-280"
        bodyClassName="p-5"
      >
        <div className="grid gap-x-10 gap-y-7 sm:grid-cols-2 lg:grid-cols-3">
          {sections(t).map(([title, rows]) => (
            <section key={title}>
              <h3 className="mb-3 border-b pb-1.5 text-[11px] font-semibold tracking-[0.14em] text-muted-foreground uppercase">
                {title}
              </h3>
              <ul className="flex flex-col gap-1.5 text-sm">
                {rows.map(([label, keys]) => (
                  <li key={label} className="flex items-center justify-between gap-3">
                    <span>{label}</span>
                    <KbdGroup className="shrink-0">
                      {keys.map((k, i) => (
                        <Kbd key={i}>{k}</Kbd>
                      ))}
                    </KbdGroup>
                  </li>
                ))}
              </ul>
            </section>
          ))}
        </div>
      </DialogFrame>
    </Dialog>
  );
}
