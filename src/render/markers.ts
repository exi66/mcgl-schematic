import * as THREE from 'three';
import { disposeObject, makeMeasureBox, type Cell } from './overlays';
import { accentColor, accentHoverColor } from './theme-color';

// What is drawn over the scene besides the blocks: the outline of the block under the cursor, of the selected block,
// the measuring box, and the 3D layers of plugins.

export class Markers {
  private measureObj?: THREE.Group;
  private selectObj?: THREE.LineSegments;
  private hoverBox?: THREE.LineSegments;
  private hoverCell: Cell | null = null;
  private selectedCell: Cell | null = null;
  private readonly pluginOverlays = new Map<string, THREE.Object3D>();

  constructor(
    private readonly scene: THREE.Scene,
    private readonly requestRender: () => void,
    private readonly isDark: () => boolean,
  ) {}

  private outline(color: THREE.ColorRepresentation, size = 1.004): THREE.LineSegments {
    const geo = new THREE.EdgesGeometry(new THREE.BoxGeometry(size, size, size));
    const l = new THREE.LineSegments(
      geo,
      new THREE.LineBasicMaterial({ color, depthTest: false, transparent: true, opacity: 0.9 }),
    );
    l.renderOrder = 10;
    this.scene.add(l);
    return l;
  }

  setHover(pos: Cell | null, height = 1): void {
    this.hoverCell = pos;
    this.hoverBox ??= this.outline(accentHoverColor(this.isDark()));
    this.syncHoverBox();
    if (pos) {
      this.hoverBox.scale.y = height;
      this.hoverBox.position.set(pos.x + 0.5, pos.y + height / 2, pos.z + 0.5);
    }
    this.requestRender();
  }

  /** The hover outline is hidden over the selected block: its own outline already marks it. */
  private syncHoverBox(): void {
    if (!this.hoverBox) return;
    const h = this.hoverCell,
      s = this.selectedCell;
    this.hoverBox.visible = h !== null && !(s && h.x === s.x && h.y === s.y && h.z === s.z);
  }

  setSelected(pos: Cell | null, height = 1): void {
    this.selectedCell = pos;
    this.selectObj ??= this.outline(accentColor(this.isDark()), 1.05);
    this.selectObj.visible = pos !== null;
    this.syncHoverBox();
    if (pos) {
      this.selectObj.scale.y = height;
      this.selectObj.position.set(pos.x + 0.5, pos.y + height / 2, pos.z + 0.5);
    }
    this.requestRender();
  }

  /** The theme changed: the outlines take the new accent colour. */
  recolor(dark: boolean): void {
    if (this.selectObj) (this.selectObj.material as THREE.LineBasicMaterial).color.copy(accentColor(dark));
  }

  /** Box between two cells with its dimensions, or null to clear. */
  setMeasure(a: Cell | null, b?: Cell | null): void {
    if (this.measureObj) {
      this.scene.remove(this.measureObj);
      disposeObject(this.measureObj);
      this.measureObj = undefined;
    }
    if (a && b) {
      this.measureObj = makeMeasureBox(a, b);
      this.scene.add(this.measureObj);
    }
    this.requestRender();
  }

  /** Removes every plugin's layer (they belong to the schematic they were made for). */
  clearPluginOverlays(): void {
    for (const key of [...this.pluginOverlays.keys()]) this.setPluginOverlay(key, null);
  }

  /** A plugin's 3D layer: shows, replaces or (null) removes the object under the plugin's key. */
  setPluginOverlay(key: string, object: THREE.Object3D | null): void {
    const old = this.pluginOverlays.get(key);
    // The same object again: the plugin has changed it in place and wants it drawn.
    if (old && old !== object) {
      this.scene.remove(old);
      disposeObject(old);
      this.pluginOverlays.delete(key);
    }
    if (object && object !== old) {
      this.pluginOverlays.set(key, object);
      this.scene.add(object);
    }
    this.requestRender();
  }
}
