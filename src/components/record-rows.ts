// A tile entity record (SCHEMATIC.md) in words, for the block card. A value without a name is shown as it is in the
// file; a key this does not know is not shown.
import i18next from 'i18next';
import { itemInfo } from '../blocks/iteminfo';
import { blockName } from '../blocks/pool';
import type { NbtCompound, NbtValue } from '../schematic/nbt';
import type ru from '../messages/ru.json';
import { teNumber, teString } from '../schematic/tile-entities';

export interface RecordRow {
  label: string;
  value: string;
}

type Tables = (typeof ru)['record'];
type TableName = {
  [K in keyof Tables]: Tables[K] extends string ? never : K;
}[keyof Tables];

/** A word of one of the tables of `record` in the messages; undefined — the table does not have the key. */
function word(table: TableName, key: string | number | undefined): string | undefined {
  if (key === undefined) return undefined;
  const path = `record.${table}.${key}`;
  return i18next.exists(path) ? i18next.t(path as 'record.yes') : undefined;
}

/** A value of a record in words; one without a name is shown as it is in the file. */
function named(table: TableName, key: string | number | undefined): string | undefined {
  return key === undefined ? undefined : (word(table, key) ?? String(key));
}

/** A skull's yaw: the four sides by name, anything between in degrees. */
function yawText(yaw: number): string {
  const side = ['south', 'west', 'north', 'east'][yaw / 90];
  return word('sides', side) ?? i18next.t('record.degrees', { n: Math.round(yaw) });
}

function stackText(v: NbtValue | undefined): string | undefined {
  if (typeof v !== 'object' || v === null || Array.isArray(v) || ArrayBuffer.isView(v)) return undefined;
  const { id, Damage, Count } = v as NbtCompound;
  if (typeof id !== 'number' || id <= 0) return undefined;
  const damage = typeof Damage === 'number' ? Damage : 0;
  // A few rows of the game's list have an empty name.
  const name =
    (id < 256 ? blockName(id, damage) : itemInfo(id, damage)?.[0]) || i18next.t('record.unknownItem', { id, damage });
  return typeof Count === 'number' && Count > 1 ? `${name} × ${Count}` : name;
}

/** The rows of the record of the block id:meta. */
export function recordRows(id: number, meta: number, te: NbtCompound): RecordRow[] {
  const rows: RecordRow[] = [];
  const add = (label: keyof Tables['labels'], value: string | undefined) => {
    if (value) rows.push({ label: i18next.t(`record.labels.${label}`), value });
  };
  const of = (value: number, max: number) => i18next.t('record.of', { value, max });
  const number = (key: string) => teNumber(te, key);

  add('part', named('parts', teString(te, 'part')));
  add('facing', named('sides', teString(te, 'facing')));
  add('other', named('sideNames', teString(te, 'other')));

  // The item of a record means what the block makes of it.
  if (id === 187) {
    const worn = number('item');
    add('onHead', worn ? stackText({ id: worn }) : undefined);
  } else {
    const label =
      id === 79
        ? 'inside'
        : id === 188
          ? 'plant'
          : id === 189 && meta === 0
            ? 'cloth'
            : id === 189 && meta === 1
              ? 'cushion'
              : 'item';
    add(label, stackText(te.item));
  }
  if (Array.isArray(te.Items))
    add(
      'Items',
      te.Items.map(stackText)
        .filter((s): s is string => !!s)
        .join(', '),
    );

  const lines = [1, 2, 3, 4]
    .map((n) => teString(te, `Text${n}`)?.replace(/§./g, ''))
    .filter((line): line is string => !!line);
  add('text', lines.join('\n'));

  for (const key of ['EntityId', 'mob'] as const) {
    const mob = teString(te, key);
    add(key, named('mobs', mob || undefined));
  }
  add('material', named('materials', teString(te, 'material')));

  const door = number('type');
  if (door !== undefined) add('door', i18next.t('record.number', { n: door + 1 }));

  add('variant', named('woods', number('variant')));
  add('liquid', named('liquids', teString(te, 'liquid')));
  const level = number('level');
  // A cauldron has three levels, a jar six.
  if (level !== undefined) add('level', of(level, id === 211 ? 3 : 6));
  const amount = number('amount');
  if (amount !== undefined) add('amount', of(amount, meta === 14 ? 2048 : 512));

  const yaw = number('yaw');
  if (yaw !== undefined) add('yaw', yawText(yaw));
  const pitch = Math.round(number('pitch') ?? 0);
  if (pitch) add('pitch', i18next.t(pitch > 0 ? 'record.pitchDown' : 'record.pitchUp', { n: Math.abs(pitch) }));
  add('race', named('races', teString(te, 'race')));
  add('name', teString(te, 'name')?.replace(/§./g, ''));
  if (number('idPlayer')) add('idPlayer', String(number('idPlayer')));

  if (number('paper')) add('paper', i18next.t('record.yes'));
  if (number('withCauldron')) add('withCauldron', i18next.t('record.joinedYes'));
  if (number('joined')) add('joined', i18next.t('record.joinedYes'));

  const bits = number('connections');
  const sides = ['down', 'up', 'north', 'south', 'west', 'east'];
  if (bits !== undefined)
    add(
      'connections',
      sides
        .filter((_, k) => bits & (1 << k))
        .map((s) => word('sideNames', s))
        .join(', '),
    );
  add('pipe', named('pipes', number('pipe')));
  if (te.sideColors instanceof Int8Array)
    add(
      'sideColors',
      Array.from(te.sideColors)
        .map((c, k) => (c > 0 ? `${word('sideNames', sides[k])}: ${named('dyes', c)}` : ''))
        .filter(Boolean)
        .join(', '),
    );
  add('markColor', named('dyes', number('markColor')));
  return rows;
}
