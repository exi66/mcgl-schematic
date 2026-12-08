// Minimal NBT writer with explicit tag types.

import { COMPOUND_TAGS, LIST_TAGS, TAG, type NbtCompound, type NbtValue } from './nbt';

export type Tagged =
  | { t: 'byte' | 'short' | 'int' | 'float' | 'double'; v: number }
  | { t: 'long'; v: bigint }
  | { t: 'intArray'; v: Int32Array }
  | { t: 'longArray'; v: BigInt64Array }
  | { t: 'string'; v: string }
  | { t: 'byteArray'; v: Uint8Array }
  | { t: 'list'; of: number; v: Tagged[] }
  | { t: 'compound'; v: Record<string, Tagged> };

export const nbt = {
  byte: (v: number): Tagged => ({ t: 'byte', v }),
  short: (v: number): Tagged => ({ t: 'short', v }),
  int: (v: number): Tagged => ({ t: 'int', v }),
  float: (v: number): Tagged => ({ t: 'float', v }),
  string: (v: string): Tagged => ({ t: 'string', v }),
  byteArray: (v: Uint8Array): Tagged => ({ t: 'byteArray', v }),
  list: (of: number, v: Tagged[]): Tagged => ({ t: 'list', of, v }),
  compound: (v: Record<string, Tagged>): Tagged => ({ t: 'compound', v }),
};

const TAG_ID: Record<Tagged['t'], number> = {
  byte: TAG.Byte,
  short: TAG.Short,
  int: TAG.Int,
  float: TAG.Float,
  double: TAG.Double,
  long: TAG.Long,
  string: TAG.String,
  byteArray: TAG.ByteArray,
  intArray: TAG.IntArray,
  longArray: TAG.LongArray,
  list: TAG.List,
  compound: TAG.Compound,
};

class Writer {
  private buf = new Uint8Array(1024);
  private view = new DataView(this.buf.buffer);
  len = 0;
  private ensure(n: number): void {
    if (this.len + n <= this.buf.length) return;
    let size = this.buf.length * 2;
    while (size < this.len + n) size *= 2;
    const nb = new Uint8Array(size);
    nb.set(this.buf);
    this.buf = nb;
    this.view = new DataView(nb.buffer);
  }
  u8(v: number): void {
    this.ensure(1);
    this.view.setInt8(this.len++, (v << 24) >> 24);
  }
  i16(v: number): void {
    this.ensure(2);
    this.view.setInt16(this.len, v);
    this.len += 2;
  }
  i32(v: number): void {
    this.ensure(4);
    this.view.setInt32(this.len, v);
    this.len += 4;
  }
  f32(v: number): void {
    this.ensure(4);
    this.view.setFloat32(this.len, v);
    this.len += 4;
  }
  f64(v: number): void {
    this.ensure(8);
    this.view.setFloat64(this.len, v);
    this.len += 8;
  }
  i64(v: bigint): void {
    this.ensure(8);
    this.view.setBigInt64(this.len, v);
    this.len += 8;
  }
  bytes(b: Uint8Array): void {
    this.ensure(b.length);
    this.buf.set(b, this.len);
    this.len += b.length;
  }
  str(s: string): void {
    const b = new TextEncoder().encode(s);
    this.i16(b.length);
    this.bytes(b);
  }
  payload(t: Tagged): void {
    switch (t.t) {
      case 'byte':
        return this.u8(t.v);
      case 'short':
        return this.i16(t.v);
      case 'int':
        return this.i32(t.v);
      case 'float':
        return this.f32(t.v);
      case 'double':
        return this.f64(t.v);
      case 'long':
        return this.i64(t.v);
      case 'intArray':
        this.i32(t.v.length);
        for (const n of t.v) this.i32(n);
        return;
      case 'longArray':
        this.i32(t.v.length);
        for (const n of t.v) this.i64(n);
        return;
      case 'string':
        return this.str(t.v);
      case 'byteArray':
        this.i32(t.v.length);
        return this.bytes(t.v);
      case 'list':
        this.u8(t.v.length ? TAG_ID[t.v[0].t] : t.of);
        this.i32(t.v.length);
        for (const item of t.v) this.payload(item);
        return;
      case 'compound':
        for (const [k, v] of Object.entries(t.v)) {
          this.u8(TAG_ID[v.t]);
          this.str(k);
          this.payload(v);
        }
        this.u8(TAG.End);
        return;
    }
  }
  result(): Uint8Array {
    return this.buf.slice(0, this.len);
  }
}

/** A read value with the tag it had; a value made in code gets the tag of its JS type (numbers are ints). */
function tagged(v: NbtValue, tag: number | undefined): Tagged {
  if (typeof v === 'string') return nbt.string(v);
  if (typeof v === 'bigint') return { t: 'long', v };
  if (typeof v === 'number') {
    if (tag === TAG.Byte) return nbt.byte(v);
    if (tag === TAG.Short) return nbt.short(v);
    if (tag === TAG.Float) return nbt.float(v);
    if (tag === TAG.Double) return { t: 'double', v };
    return nbt.int(v);
  }
  if (v instanceof Int8Array) return nbt.byteArray(new Uint8Array(v.buffer, v.byteOffset, v.length));
  if (v instanceof Int32Array) return { t: 'intArray', v };
  if (v instanceof BigInt64Array) return { t: 'longArray', v };
  if (Array.isArray(v)) {
    const of = LIST_TAGS.get(v) ?? TAG.Compound;
    return nbt.list(
      of,
      v.map((item) => tagged(item, of)),
    );
  }
  return taggedCompound(v);
}

/** A read compound ready to be written again, tags kept. */
export function taggedCompound(c: NbtCompound): Tagged {
  const tags = COMPOUND_TAGS.get(c);
  return nbt.compound(Object.fromEntries(Object.entries(c).map(([k, v]) => [k, tagged(v, tags?.[k])])));
}

/** Serializes a named root compound (uncompressed). */
export function writeNbt(name: string, root: Record<string, Tagged>): Uint8Array {
  const w = new Writer();
  w.u8(TAG.Compound);
  w.str(name);
  w.payload({ t: 'compound', v: root });
  return w.result();
}
