// The icons of models are drawn with three.js, which is large: it is loaded when the first model icon is wanted, not
// with the page. Same two functions as model-icons.ts.
type Icons = typeof import('./model-icons');

let loaded: Icons | undefined;
let loading: Promise<Icons> | undefined;

/** The icon if it is already made (undefined: not yet, null: the model has none). */
export function peekModelIcon(name: string, hd: boolean): string | null | undefined {
  return loaded?.peekModelIcon(name, hd);
}

/** The icon of a model; `hd` draws it with the HD texture (where the model has one). */
export async function getModelIcon(name: string, hd: boolean): Promise<string | null> {
  loading ??= import('./model-icons').then((m) => (loaded = m));
  return (await loading).getModelIcon(name, hd);
}
