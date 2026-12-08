import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { format, resolveConfig } from 'prettier';
import notes from '../src/blocks/doc-notes.json';
import './game-data';
import { itemList } from '../src/blocks/iteminfo';
import { BLOCKS } from '../src/blocks/pool';

// BLOCKS.md: the table of the game's blocks and their status in the viewer. What the pool and the item list know
// (name, number of variants, whether the block is drawn) is generated; what only a person knows (the client's render
// type, "partly drawn", the note) is kept in src/blocks/doc-notes.json. `pnpm make:blocks-doc` rewrites the table; a
// test checks that the file is what this makes.

interface Note {
  type: string;
  partial?: boolean;
  note?: string;
}

const FILE = new URL('../BLOCKS.md', import.meta.url);
const HEADER = ['ID', 'Название', 'Вариантов', 'Тип', 'Статус', 'Примечание'];

function gameBlocks(): { id: number; name: string; variants: number }[] {
  const byId = new Map<number, { name: string; variants: number }>();
  // The table is of the blocks: the items have ids from 256.
  for (const [id, meta, name] of itemList()) {
    if (id > 255) continue;
    const e = byId.get(id) ?? { name: '', variants: 0 };
    e.variants++;
    if (meta === 0) e.name = name.replace(/\s+/g, ' ');
    byId.set(id, e);
  }
  return [...byId].map(([id, e]) => ({ id, ...e })).sort((a, b) => a.id - b.id);
}

/** The text of BLOCKS.md after the hand-written part: the totals line and the table are made again. */
export function renderBlocksDoc(current: string): string {
  const rows = gameBlocks().map((b) => {
    const n = (notes as Record<string, Note>)[b.id];
    const status = !BLOCKS.has(b.id) ? 'нет' : n?.partial ? 'частично' : 'есть';
    return { b, n, status };
  });
  const count = (s: string) => rows.filter((r) => r.status === s).length;
  const totals = `Всего блоков игры: ${rows.length}. Рисуются полностью: ${count('есть')}, частично: ${count('частично')}, не рисуются (показываются заглушкой): ${count('нет')}.`;
  const table = [
    `| ${HEADER.join(' | ')} |`,
    `| ${HEADER.map(() => '---').join(' | ')} |`,
    ...rows.map(
      ({ b, n, status }) => `| ${b.id} | ${b.name} | ${b.variants} | ${n?.type ?? ''} | ${status} | ${n?.note ?? ''} |`,
    ),
  ].join('\n');
  const head = current.slice(0, current.indexOf('| ID '));
  return head.replace(/Всего блоков игры:[^\n]*/, totals) + table + '\n';
}

/** The same, formatted as the project's prettier does (the file is checked by it). */
export async function renderFormatted(current: string): Promise<string> {
  const path = fileURLToPath(FILE);
  const options = (await resolveConfig(path)) ?? {};
  return format(renderBlocksDoc(current), { ...options, parser: 'markdown' });
}

if (process.argv[1] && fileURLToPath(import.meta.url) === process.argv[1]) {
  const current = readFileSync(FILE, 'utf-8');
  writeFileSync(FILE, await renderFormatted(current));
}
