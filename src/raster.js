export const TILE = 32;
export const TILE_PIXELS = TILE * TILE;
const colorCache = new Map();
export function rgba(hex) {
  if (!hex) return 0;
  if (!colorCache.has(hex)) colorCache.set(hex, (0xff000000 | parseInt(hex.slice(5, 7), 16) << 16 | parseInt(hex.slice(3, 5), 16) << 8 | parseInt(hex.slice(1, 3), 16)) >>> 0);
  return colorCache.get(hex);
}
export function hex(value) { return value ? '#' + [value & 255, value >>> 8 & 255, value >>> 16 & 255].map(n => n.toString(16).padStart(2, '0')).join('') : null; }
// Copy-on-write tiles: a blank 1024² frame has no pixel buffers. Editing a frame
// copies only touched 32² tiles; history and duplicate frames share the rest.
export class Raster {
  constructor(width = 1024, height = width, tiles = []) {
    this.width = width; this.height = height; this.columns = Math.ceil(width / TILE);
    this.tiles = new Map(tiles); this.owned = new Set(); this.dirty = new Set(); this.revision = 0;
  }
  clone() { return new Raster(this.width, this.height, this.tiles); }
  equals(other) { return this.width === other.width && this.height === other.height && this.tiles.size === other.tiles.size && [...this.tiles].every(([key, data]) => { const next = other.tiles.get(key); return next && (next === data || data.every((value, i) => value === next[i])); }); }
  get(x, y) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return 0;
    return this.tiles.get(Math.floor(y / TILE) * this.columns + Math.floor(x / TILE))?.[(y % TILE) * TILE + x % TILE] ?? 0;
  }
  set(x, y, value) {
    if (x < 0 || y < 0 || x >= this.width || y >= this.height) return;
    const key = Math.floor(y / TILE) * this.columns + Math.floor(x / TILE), index = (y % TILE) * TILE + x % TILE;
    let data = this.tiles.get(key);
    if ((data?.[index] ?? 0) === value) return;
    if (!this.owned.has(key)) { data = data ? data.slice() : new Uint32Array(TILE_PIXELS); this.tiles.set(key, data); this.owned.add(key); }
    data[index] = value; this.dirty.add(key); this.revision++;
  }
  forEach(fn) {
    for (const [key, data] of this.tiles) {
      const ox = key % this.columns * TILE, oy = Math.floor(key / this.columns) * TILE;
      for (let i = 0; i < TILE_PIXELS; i++) if (data[i]) { const x = ox + i % TILE, y = oy + Math.floor(i / TILE); if (x < this.width && y < this.height) fn(data[i], x, y); }
    }
  }
  dense() { const data = new Uint32Array(this.width * this.height); this.forEach((v, x, y) => { data[y * this.width + x] = v; }); return data; }
  seal() { for (const key of this.owned) if (!this.tiles.get(key).some(Boolean)) this.tiles.delete(key); this.owned.clear(); return this; }
  static fromDense(data, width, height = width) { const frame = new Raster(width, height); for (let i = 0; i < data.length; i++) if (data[i]) frame.set(i % width, Math.floor(i / width), data[i]); return frame.seal(); }
}
export const frameWire = frame => ({ width: frame.width, height: frame.height, tiles: [...frame.tiles] });
export const frameFromWire = value => new Raster(value.width, value.height, value.tiles);
