/** Where the shown schematic came from: a link, or (no url) a file from disk. */
export interface Source {
  name: string;
  url?: string;
  /**
   * Made or changed in the app and not saved to a file yet: going elsewhere would lose it, so the app asks first (see
   * `guard`). A schematic from a file or a link is saved by definition. Every change of the blocks sets it, a plugin's
   * result included (see `openSchematic` of the window host).
   */
  unsaved?: boolean;
}
