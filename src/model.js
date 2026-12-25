import {Raster, rgba, hex, TILE_PIXELS} from './raster.js';
export const SIZES = [32, 64, 128, 256, 512, 1024];
export const RATES = [6, 12, 24, 30, 60, 120];
export const DEFAULT_SIZE = 1024;
export const MAX_FRAMES = 1500;
export function newProject(size = DEFAULT_SIZE) { return {format: 'ilpix', version: 2, width: size, height: size, name: 'Моя анимация', fps: 12, frames: [new Raster(size)]}; }

const rasterWire = frame => ({width: frame.width, height: frame.height, tiles: [...frame.tiles]});
export function projectWire(p) {
  return {...p, frames: p.frames.map(rasterWire), layers: p.layers?.map(layer => ({...layer, frames: layer.frames.map(rasterWire)}))};
}
export function fromProjectWire(p) {
  const raster = f => new Raster(f.width, f.height, f.tiles);
  return {...p, frames: p.frames.map(raster), layers: p.layers?.map(layer => ({...layer, frames: layer.frames.map(raster)}))};
}

export function packProject(p) {
  const palette = [null], indices = new Map();
  const packFrame = frame => {
    const tiles = [];
    for (const [key, data] of frame.tiles) {
      const runs = []; let previous = -1, count = 0, nonempty = false;
      for (const value of data) {
        let index = 0;
        if (value) {
          nonempty = true;
          if (!indices.has(value)) { indices.set(value, palette.length); palette.push(hex(value)); }
          index = indices.get(value);
        }
        if (index === previous) count++;
        else { if (count) runs.push(count, previous); previous = index; count = 1; }
      }
      if (count) runs.push(count, previous);
      if (nonempty) tiles.push([key, runs]);
    }
    return {tiles};
  };
  const frames = p.frames.map(packFrame);
  const layers = p.layers?.map(layer => ({
    id: layer.id, name: layer.name, shared: layer.shared, visible: layer.visible,
    locked: layer.locked, frames: layer.frames.map(packFrame)
  }));
  return {format: 'ilpix', version: 2, width: p.width, height: p.height,
    name: p.name, fps: p.fps, palette, frames, ...(layers ? {layers, activeLayerId: p.activeLayerId} : {})};
}
function invalid() { throw new Error('Файл ilpix повреждён или имеет неподдерживаемый формат.'); }

export function unpackProject(p) {
  if (!p || p.format !== 'ilpix' || ![1, 2].includes(p.version) || !SIZES.includes(p.width) || p.height !== p.width || typeof p.name !== 'string' || !RATES.includes(p.fps) || !Array.isArray(p.frames) || !p.frames.length || p.frames.length > MAX_FRAMES) invalid();
  let totalTiles = 0, uniqueTiles = 0;
  // Previously 32,768 blocks TOTAL rejected normal long animations, even when
  // every frame reused exactly the same solid background.
  const MAX_RECORDS = 4_000_000, MAX_UNIQUE_TILES = 65536;
  const countTiles = () => { if (++totalTiles > MAX_RECORDS) throw new Error('Слишком много блоков изображения в проекте.'); };
  let frames, layers;
  if (p.version === 1) {
    frames = p.frames.map(data => {
      if (!Array.isArray(data) || data.length !== p.width * p.height) invalid();
      const f = new Raster(p.width);
      data.forEach((c, i) => { if (c !== null && (typeof c !== 'string' || !/^#[0-9a-f]{6}$/i.test(c))) invalid(); if (c) f.set(i % p.width, Math.floor(i / p.width), rgba(c)); });
      for (const key of f.tiles.keys()) countTiles(); return f.seal();
    });
  } else {
    if (!Array.isArray(p.palette) || p.palette[0] !== null || p.palette.length > 1048577 || !p.palette.slice(1).every(c => typeof c === 'string' && /^#[0-9a-f]{6}$/i.test(c))) invalid();
    const palette = p.palette.map(rgba), maxTiles = Math.ceil(p.width / 32) ** 2;
    // Identical blocks are interned across frames/layers and copied on write.
    // This makes hundreds of almost identical full-size frames affordable.
    const blocks = new Map();
    const unpackFrame = frame => {
      if (!Array.isArray(frame?.tiles) || frame.tiles.length > maxTiles) invalid();
      const f = new Raster(p.width), seen = new Set();
      for (const tile of frame.tiles) {
        if (!Array.isArray(tile) || tile.length !== 2) invalid();
        const [key, runs] = tile;
        if (!Number.isInteger(key) || key < 0 || key >= maxTiles || seen.has(key) || !Array.isArray(runs) || runs.length % 2 || runs.length > TILE_PIXELS * 2) invalid();
        seen.add(key); countTiles(); let offset = 0;
        for (let j = 0; j < runs.length; j += 2) {
          const n = runs[j], index = runs[j + 1];
          if (!Number.isInteger(n) || n < 1 || n + offset > TILE_PIXELS || !Number.isInteger(index) || index < 0 || index >= palette.length) invalid();
          offset += n;
        }
        if (offset !== TILE_PIXELS) invalid();
        const signature = runs.join(',');
        let data = blocks.get(signature);
        if (!data) {
          if (++uniqueTiles > MAX_UNIQUE_TILES) throw new Error('Слишком много различных блоков: проект не поместится в память.');
          data = new Uint32Array(TILE_PIXELS); let at = 0;
          for (let j = 0; j < runs.length; j += 2) { data.fill(palette[runs[j + 1]], at, at + runs[j]); at += runs[j]; }
          blocks.set(signature, data);
        }
        if (data.some(Boolean)) f.tiles.set(key, data);
      }
      return f.seal();
    };
    frames = p.frames.map(unpackFrame);
    if (p.layers !== undefined) {
      if (!Array.isArray(p.layers) || !p.layers.length || p.layers.length > 12) invalid();
      const ids = new Set();
      layers = p.layers.map(layer => {
        if (!layer || typeof layer.id !== 'string' || !layer.id || ids.has(layer.id) || typeof layer.name !== 'string' || layer.name.length > 80 || typeof layer.shared !== 'boolean' || typeof layer.visible !== 'boolean' || typeof layer.locked !== 'boolean' || !Array.isArray(layer.frames) || layer.frames.length !== (layer.shared ? 1 : frames.length)) invalid();
        ids.add(layer.id);
        return {...layer, frames: layer.frames.map(unpackFrame)};
      });
    }
  }
  return {format: 'ilpix', version: 2, width: p.width, height: p.height,
    name: p.name.slice(0, 60) || 'Моя анимация', fps: p.fps, frames,
    ...(layers ? {layers, activeLayerId: layers.some(l => l.id === p.activeLayerId) ? p.activeLayerId : layers.at(-1).id} : {})};
}
// Displayed brush width matches the actual number of pixels at 1024 resolution.
export function brushPixels(label, size) {
  return Math.max(1, Math.round(Math.max(1, Math.min(16, label)) * size / 1024));
}
