// The transforms of the client's tile entity renderers: a matrix built like the GL stack (each call applies to the
// points before the ones already there).

export type V3 = [number, number, number];

export class Matrix {
  private constructor(private readonly m: readonly number[]) {}

  static identity(): Matrix {
    return new Matrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0]);
  }

  private mul(b: readonly number[]): Matrix {
    const a = this.m;
    const out = new Array<number>(12);
    for (let r = 0; r < 3; r++)
      for (let c = 0; c < 4; c++)
        out[r * 4 + c] =
          a[r * 4] * b[c] + a[r * 4 + 1] * b[4 + c] + a[r * 4 + 2] * b[8 + c] + (c === 3 ? a[r * 4 + 3] : 0);
    return new Matrix(out);
  }

  translate(x: number, y: number, z: number): Matrix {
    return this.mul([1, 0, 0, x, 0, 1, 0, y, 0, 0, 1, z]);
  }

  scale(x: number, y = x, z = x): Matrix {
    return this.mul([x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0]);
  }

  /** Degrees, counterclockwise looking against the axis (glRotatef). */
  rotateX(deg: number): Matrix {
    const [s, c] = sinCos(deg);
    return this.mul([1, 0, 0, 0, 0, c, -s, 0, 0, s, c, 0]);
  }

  rotateY(deg: number): Matrix {
    const [s, c] = sinCos(deg);
    return this.mul([c, 0, s, 0, 0, 1, 0, 0, -s, 0, c, 0]);
  }

  rotateZ(deg: number): Matrix {
    const [s, c] = sinCos(deg);
    return this.mul([c, -s, 0, 0, s, c, 0, 0, 0, 0, 1, 0]);
  }

  apply(x: number, y: number, z: number): V3 {
    const m = this.m;
    return [
      m[0] * x + m[1] * y + m[2] * z + m[3],
      m[4] * x + m[5] * y + m[6] * z + m[7],
      m[8] * x + m[9] * y + m[10] * z + m[11],
    ];
  }
}

function sinCos(deg: number): [number, number] {
  const a = (deg * Math.PI) / 180;
  return [Math.sin(a), Math.cos(a)];
}
