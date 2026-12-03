// The simulation service (its URL: VITE_SIMULATED_API_URL), its БАК branch. The rules of the simulation live there; the
// app sends the schematic and the rings of the terminals and draws what comes back.

import { z } from 'zod';

export const API_URL: string = import.meta.env.VITE_SIMULATED_API_URL ?? 'https://simulated-plugin.mcgl.exi.moe';

const cell = z.object({ x: z.number(), y: z.number(), z: z.number() });

const launchSchema = z.object({
  terminal: cell,
  rings: z.number(),
  uranium: z.number(),
  assembly: z.object({ terminals: z.number(), sources: z.number(), iron: z.number() }),
  status: z.enum(['reaction', 'dead', 'not_launched']),
  reason: z
    .enum(['assembly', 'no_source', 'not_a_source', 'no_iron', 'deadEnd', 'rotate', 'timeout', 'negativeSpeed'])
    .nullable(),
  cell: cell.nullish(),
  window: z.enum(['lead', 'plutonium', 'titanium']).nullish(),
  speed: z.number().optional(),
  path: z
    .object({
      y: z.number(),
      /** [tick, x, z, speed, laps]; x and z are continuous: cell n is [n, n + 1). */
      points: z.array(z.tuple([z.number(), z.number(), z.number(), z.number(), z.number()])).min(1),
    })
    .optional(),
});

const responseSchema = z.object({
  chances: z.object({ lead: z.number(), plutonium: z.number(), titanium: z.number() }),
  launches: z.array(launchSchema),
});

export type Cell = z.infer<typeof cell>;
export type Launch = z.infer<typeof launchSchema>;
export type SimulateResponse = z.infer<typeof responseSchema>;
export type ErrorCode = 'network' | 'timeout' | 'too_large' | 'too_slow' | 'no_block_at' | 'server';

export class ApiError extends Error {
  constructor(readonly code: ErrorCode) {
    super(code);
  }
}

export interface SimulateRequest {
  /** The .schematic file. */
  schematic: Uint8Array;
  /** A particle source: the launches of the terminals that shoot from it, with paths. */
  at: Cell;
  terminals: (Cell & { rings: number })[];
}

function base64(bytes: Uint8Array): string {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

const TIMEOUT_MS = 20_000;

export async function simulate({ schematic, at, terminals }: SimulateRequest): Promise<SimulateResponse> {
  let res: Response;
  try {
    res = await fetch(`${API_URL}/v1/bak/simulate`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ schematic: base64(schematic), at: { x: at.x, y: at.y, z: at.z }, terminals }),
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
  } catch (e) {
    throw new ApiError(e instanceof DOMException && e.name === 'TimeoutError' ? 'timeout' : 'network');
  }
  const body: unknown = await res.json().catch(() => null);
  if (!res.ok) {
    const code = z.object({ error: z.object({ code: z.string() }) }).safeParse(body).data?.error.code;
    // A proxy in front of the service answers 413 without the service's body.
    if (res.status === 413 || code === 'too_large') throw new ApiError('too_large');
    throw new ApiError(code === 'too_slow' || code === 'no_block_at' ? code : 'server');
  }
  const parsed = responseSchema.safeParse(body);
  if (!parsed.success) throw new ApiError('server');
  return parsed.data;
}
