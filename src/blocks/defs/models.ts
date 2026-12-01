import { FULL } from '../../render/faces';
import { all, def } from '../define';

// ── Models picked by the client's model table (render type 122) ───────────────
// Exchange 142: a cube of terrain slots (grey sides 256, a red circle on the top and bottom 257). Meta 1 (the
// interplanetary exchange) is not in the game: nothing is drawn.
def({
  id: 142,
  key: 'forex',
  name: 'Биржа',
  group: 'machines',
  render: 'boxes',
  tex: (s) => (s <= 1 ? 257 : 256),
  boxes: (_v, _x, _y, _z, m) => (m === 1 ? [] : [FULL]),
  color: '#5a6d7a',
});
def({
  id: 188,
  key: 'flowerpot',
  name: 'Цветочный горшок',
  group: 'base',
  render: 'model',
  tex: all(4),
  opaque: false,
  model: () => 'halloween/head_pot',
  color: '#a85a3a',
});
// Decor 189: the model by meta (the size and the cloth of the table are in the tile entity; the plain table is drawn).
const DECOR = ['table/size-1', 'table/chair', 'table/coffee_table', 'cookies', 'halloween/head_potion'];
def({
  id: 189,
  key: 'decorate',
  name: 'Деревянный стол',
  group: 'base',
  render: 'model',
  tex: all(785),
  opaque: false,
  model: (m) => DECOR[m] ?? DECOR[0],
  models: [...DECOR, 'table/size-2', 'table/size-4', 'table/tablecloth-1', 'table/tablecloth-2', 'table/tablecloth-3'],
  color: '#a98a52',
});
