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
      <p>{t('simulated.about.intro')}</p>
      <ul className="list-disc space-y-1 pl-4">
        <li>
          <Trans
            i18nKey="simulated.about.bak"
            components={{
              wiki: <a href={WIKI} target="_blank" rel="noreferrer" className="text-primary hover:underline" />,
            }}
          />
          <ul className="list-[circle] pl-4">
            <li>{t('simulated.about.terminal')}</li>
            <li>{t('simulated.about.source')}</li>
          </ul>
        </li>
      </ul>
      <p>{t('simulated.about.planned')}</p>
      <ul className="list-disc space-y-1 pl-4">
        <li>{t('simulated.about.fluids')}</li>
        <li>{t('simulated.about.tnt')}</li>
      </ul>
      <div className="space-y-3 border-t pt-3">
        <p>{t('simulated.about.consent')}</p>
        <div className="flex items-center gap-3">
          <Switch id="simulated-consent" checked={enabled} onCheckedChange={setEnabled} />
          <Label htmlFor="simulated-consent" className="text-foreground">
            {t('simulated.about.agree')}
          </Label>
        </div>
      </div>
    </div>
  );
}
