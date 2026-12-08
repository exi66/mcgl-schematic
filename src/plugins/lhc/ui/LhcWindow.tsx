import { Link2 } from 'lucide-react';
import { useMemo, useState } from 'react';
import { Trans, useTranslation } from 'react-i18next';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import type { PluginWindowProps } from '../../api';
import { BlockCounts, runTask } from '../../sdk';
import { buildBak, type Built } from '../core/convert';
import { LhcError, parseScheme, schemeCode, schemeFetchUrl, SITE, type LhcScheme } from '../core/scheme';

// The window of the BAK import: the link of a scheme of the LHCreator editor (mc.sinair.net) goes in, a schematic of
// the collider comes out.

/** The game wiki's article about the collider. */
const WIKI = 'https://forum.minecraft-galaxy.ru/wiki/93';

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

export function LhcWindow({ host }: PluginWindowProps) {
  const { t } = useTranslation();
  const [link, setLink] = useState('');
  /** What the site answered. */
  const [text, setText] = useState('');
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);

  const code = schemeCode(link);
  const result = useMemo(() => read(text), [text]);
  const ok = result && 'built' in result ? result : null;

  const load = async () => {
    if (!code) return;
    setLoading(true);
    setFailed(false);
    setText('');
    const task = runTask(
      async ({ signal }) => {
        const response = await fetch(schemeFetchUrl(code), { signal });
        return response.text();
      },
      { timeout: 20_000 },
    );
    const r = await task.result;
    if (r.ok) setText(r.value);
    else if (r.state !== 'cancelled') setFailed(true);
    setLoading(false);
  };

  const create = () => {
    if (!ok) return;
    host.openSchematic(ok.built.schematic, `${ok.scheme.name ?? t('lhc.defaultName')}.schematic`);
  };

  return (
    <div className="space-y-4 p-4">
      <p className="text-xs text-muted-foreground">
        <Trans
          i18nKey="lhc.intro"
          components={{
            wiki: <a href={WIKI} target="_blank" rel="noreferrer" className="text-primary hover:underline" />,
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
          <BlockCounts counts={ok.built.stats.counts} />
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
