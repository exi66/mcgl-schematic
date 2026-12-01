import { Link2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { variantName } from '../../blocks/pool';
import { BlockIcon } from '../../components/BlockIcon';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PluginWindowProps } from '../api';
import { buildBak, type Built } from './convert';
import { LhcError, parseScheme, schemeCode, schemeFetchUrl, SITE, type LhcScheme } from './scheme';

// The window of the BAK import: the link of a scheme of the LHCreator editor (mc.sinair.net) goes in, a schematic of
// the collider comes out.

/** Parses the text and builds the schematic; the error text when it is not a scheme. */
function read(text: string): { scheme: LhcScheme; built: Built } | { error: string } | null {
  if (text.trim() === '') return null;
  try {
    const scheme = parseScheme(text);
    return { scheme, built: buildBak(scheme) };
  } catch (e) {
    if (e instanceof LhcError) return { error: e.message };
    throw e;
  }
}

export function LhcWindow({ host, onClose }: PluginWindowProps) {
  const { t, i18n } = useTranslation();
  const [link, setLink] = useState('');
  /** What the site answered. */
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const fmt = new Intl.NumberFormat(i18n.language);

  const code = schemeCode(link);
  const result = useMemo(() => read(text), [text]);
  const ok = result && 'built' in result ? result : null;

  /** The site does not let other sites read its data (only the dev server has a proxy), so the browser may refuse. */
  const load = async () => {
    if (!code) return;
    setLoading(true);
    setFailed(false);
    setText('');
    try {
      const response = await fetch(schemeFetchUrl(code));
      setText(await response.text());
    } catch {
      setFailed(true);
    } finally {
      setLoading(false);
    }
  };

  const create = () => {
    if (!ok) return;
    host.openSchematic(ok.built.schematic, `${ok.scheme.name ?? t('lhc.defaultName')}.schematic`);
    // On a phone the window covers the screen: it gives way to the schematic it has made.
    if (window.matchMedia('(max-width: 639px)').matches) onClose();
  };

  const counts = ok ? [...ok.built.stats.counts].sort((a, b) => b[1] - a[1]) : [];

  return (
    <div className="space-y-4 p-4">
      <p className="text-xs text-muted-foreground">
        <Trans
          i18nKey="lhc.intro"
          components={{
            site: <a href={SITE} target="_blank" rel="noreferrer" className="text-primary hover:underline" />,
          }}
        />
      </p>

      <div className="space-y-1.5">
        <div className="flex items-center gap-2">
          <Input
            value={link}
            onChange={(e) => setLink(e.target.value)}
            onKeyDown={(e) => e.key === 'Enter' && void load()}
            placeholder="https://mc.sinair.net/scheme/…"
            aria-label={t('lhc.link')}
            className="h-8 text-xs"
          />
          <Button variant="outline" className="h-8 shrink-0 gap-1.5 text-xs" disabled={!code || loading} onClick={load}>
            <Link2 className="size-3.5" />
            {t('lhc.load')}
          </Button>
        </div>
        {failed && <p className="text-xs text-destructive">{t('lhc.blocked')}</p>}
        {result && 'error' in result && <p className="text-xs text-destructive">{result.error}</p>}
      </div>

      {ok && (
        <div className="space-y-3 border-t pt-3">
          <div className="text-sm font-semibold">{ok.scheme.name ?? t('lhc.defaultName')}</div>
          <p className="text-xs text-muted-foreground tabular-nums">
            {t('lhc.stats', {
              width: ok.built.stats.width,
              length: ok.built.stats.length,
              height: ok.built.schematic.height,
            })}
          </p>
          <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
            {counts.map(([id, n]) => (
              <li key={id} className="flex items-center justify-between gap-2">
                <span className="flex min-w-0 items-center gap-1.5">
                  <BlockIcon id={id} meta={0} size={16} />
                  <span className="truncate">{variantName(id, 0)}</span>
                </span>
                <span className="tabular-nums">{fmt.format(n)}</span>
              </li>
            ))}
          </ul>
          {ok.built.stats.skipped + ok.scheme.widgets > 0 && (
            <p className="text-xs text-muted-foreground">
              {t('lhc.skipped', { blocks: ok.built.stats.skipped, labels: ok.scheme.widgets })}
            </p>
          )}
          {ok.built.stats.conflicts > 0 && (
            <p className="text-xs text-destructive">{t('lhc.conflicts', { count: ok.built.stats.conflicts })}</p>
          )}
          <Button className="h-9 w-full text-xs" onClick={create}>
            {t('lhc.create')}
          </Button>
        </div>
      )}
    </div>
  );
}
