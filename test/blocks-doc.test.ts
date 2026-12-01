import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { renderFormatted } from '../scripts/blocks-doc';

// BLOCKS.md is made by `pnpm make:blocks-doc` from the pool, the item list and src/blocks/doc-notes.json.
describe('BLOCKS.md', () => {
  it('is what the generator makes (run `pnpm make:blocks-doc` after a change of the pool or the notes)', async () => {
    const text = readFileSync(new URL('../BLOCKS.md', import.meta.url), 'utf-8');
    expect(await renderFormatted(text)).toBe(text);
  });
});
