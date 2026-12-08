import { useTranslation } from 'react-i18next';
import { variantName } from '../../../blocks/pool';
import { BlockIcon } from '../../../components/BlockIcon';

/** A list of blocks with their counts, the most numerous first (two columns). `counts` is "id:meta" → count. */
export function BlockCounts({ counts }: { counts: ReadonlyMap<string, number> }) {
  const { i18n } = useTranslation();
  const fmt = new Intl.NumberFormat(i18n.language);
  const rows = [...counts]
    .map(([key, n]) => {
      const [id, meta] = key.split(':').map(Number);
      return { key, id, meta, n };
    })
    .sort((a, b) => b.n - a.n);
  return (
    <ul className="grid grid-cols-2 gap-x-4 gap-y-1 text-xs">
      {rows.map((r) => (
        <li key={r.key} className="flex items-center justify-between gap-2">
          <span className="flex min-w-0 items-center gap-1.5">
            <BlockIcon id={r.id} meta={r.meta} size={16} />
            <span className="truncate">{variantName(r.id, r.meta)}</span>
          </span>
          <span className="tabular-nums">{fmt.format(r.n)}</span>
        </li>
      ))}
    </ul>
  );
}
