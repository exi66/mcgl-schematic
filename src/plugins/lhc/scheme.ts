import i18next from 'i18next';

// A scheme of the LHCreator editor (mc.sinair.net): the plan of a particle collider (БАК). The data the site gives:
// `scheme.php?type=get&link=<code>` answers {"result":true,"scheme":"<JSON string>","name":"…",…}, and the string is
// {"version":1,"scheme":[{"x","y","id"}],"widgets":[…]} (version 0: the bare array of cells). Several entries with the
// same x and y are several blocks in one cell.

export const SITE = 'https://mc.sinair.net/';

export interface LhcCell {
  x: number;
  y: number;
  id: number;
}

export interface LhcScheme {
  /** The name given on the site. */
  name: string | null;
  cells: LhcCell[];
  /** Labels (widgets) of the editor; they are not carried over. */
  widgets: number;
}

export class LhcError extends Error {}

/** The data URL of a scheme. */
export const schemeDataUrl = (code: string): string => `${SITE}scheme.php?type=get&link=${encodeURIComponent(code)}`;

/**
 * Where the app fetches a scheme from. The site does not let other sites read its data, so only the dev server (it has
 * a proxy, see vite.config.ts) can; elsewhere the answer is the site's own URL, and the browser refuses.
 */
export const schemeFetchUrl = (code: string): string =>
  import.meta.env.DEV ? `/sinair/scheme.php?type=get&link=${encodeURIComponent(code)}` : schemeDataUrl(code);

const CODE = /^[A-Za-z0-9]{6,32}$/;

/** The code of a scheme from a link of the site (`…/scheme/<code>`, `…scheme.php?…link=<code>`) or the bare code. */
export function schemeCode(input: string): string | null {
  const s = input.trim();
  if (CODE.test(s)) return s;
  try {
    const url = new URL(s);
    if (url.hostname !== new URL(SITE).hostname) return null;
    const link = url.searchParams.get('link');
    if (link && CODE.test(link)) return link;
    const last = url.pathname.split('/').filter(Boolean).pop();
    return last && url.pathname.includes('/scheme/') && CODE.test(last) ? last : null;
  } catch {
    return null;
  }
}

function parseJson(text: string): unknown {
  try {
    return JSON.parse(text);
  } catch {
    throw new LhcError(i18next.t('lhc.errors.notJson'));
  }
}

const isRecord = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v);

/** The name as plain text (the site sends some strings with markup). */
const plain = (v: unknown): string | null => {
  if (typeof v !== 'string') return null;
  const t = v.replace(/<[^>]*>/g, '').trim();
  return t === '' ? null : t;
};

/** Reads what the site answered, the scheme string alone, or a file saved from either. */
export function parseScheme(text: string): LhcScheme {
  let root = parseJson(text.trim());
  let name: string | null = null;
  if (isRecord(root)) {
    if (root.result === false) throw new LhcError(plain(root.info) ?? i18next.t('lhc.errors.refused'));
    name = plain(root.name);
    // The answer of the site keeps the scheme as a string.
    if (typeof root.scheme === 'string') root = parseJson(root.scheme);
  }
  let list: unknown;
  let widgets = 0;
  if (Array.isArray(root))
    list = root; // version 0
  else if (isRecord(root)) {
    list = root.scheme;
    widgets = Array.isArray(root.widgets) ? root.widgets.length : 0;
  }
  if (!Array.isArray(list)) throw new LhcError(i18next.t('lhc.errors.noScheme'));
  const cells: LhcCell[] = [];
  for (const c of list) {
    if (isRecord(c) && Number.isInteger(c.x) && Number.isInteger(c.y) && Number.isInteger(c.id))
      cells.push({ x: c.x as number, y: c.y as number, id: c.id as number });
  }
  return { name, cells, widgets };
}
