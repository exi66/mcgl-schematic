// The window of the plugin: what it adds, and the switch that agrees to send schematics to the service.

import { Trans, useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { consent, setEnabled } from '../core/consent';

/** The game wiki's article about the collider. */
const WIKI = 'https://forum.minecraft-galaxy.ru/wiki/93';

export function BakWindow() {
  const { t } = useTranslation();
  const { enabled } = consent.use();
  return (
    <div className="space-y-4 p-4 text-xs leading-5 text-muted-foreground">
      <p>{t('bak.about.intro')}</p>
      <ul className="list-disc space-y-1 pl-4">
        <li>
          <Trans
            i18nKey="bak.about.bak"
            components={{
              wiki: <a href={WIKI} target="_blank" rel="noreferrer" className="text-primary hover:underline" />,
            }}
          />
          <ul className="list-[circle] pl-4">
            <li>{t('bak.about.terminal')}</li>
            <li>{t('bak.about.source')}</li>
          </ul>
        </li>
      </ul>
      <p>{t('bak.about.planned')}</p>
      <ul className="list-disc space-y-1 pl-4">
        <li>{t('bak.about.fluids')}</li>
        <li>{t('bak.about.tnt')}</li>
      </ul>
      <div className="space-y-3 border-t pt-3">
        <p>{t('bak.about.consent')}</p>
        <div className="flex items-center gap-3">
          <Switch id="bak-consent" checked={enabled} onCheckedChange={setEnabled} />
          <Label htmlFor="bak-consent" className="text-foreground">
            {t('bak.about.agree')}
          </Label>
        </div>
      </div>
    </div>
  );
}
