// The window of the plugin: what it adds, and the switch that agrees to send schematics to the service.

import { useTranslation } from 'react-i18next';
import { Label } from '@/components/ui/label';
import { Switch } from '@/components/ui/switch';
import { consent, setEnabled } from './consent';

export function BakWindow() {
  const { t } = useTranslation();
  const { enabled } = consent.use();
  return (
    <div className="space-y-4 p-4 text-xs leading-5">
      <p>{t('bak.about.intro')}</p>
      <ul className="list-disc space-y-1 pl-4">
        <li>{t('bak.about.terminal')}</li>
        <li>{t('bak.about.source')}</li>
      </ul>
      <div className="space-y-3 border-t pt-3">
        <p>{t('bak.about.consent')}</p>
        <div className="flex items-center gap-3">
          <Switch id="bak-consent" checked={enabled} onCheckedChange={setEnabled} />
          <Label htmlFor="bak-consent">{t('bak.about.agree')}</Label>
        </div>
      </div>
    </div>
  );
}
