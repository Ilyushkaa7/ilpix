import {Raster} from './raster.js';
// States contain immutable raster references, never whole-project deep copies.
export class History {
  constructor(limit = 100, byteLimit = 64 * 1024 * 1024) { this.entries = []; this.redos = []; this.limit = limit; this.byteLimit = byteLimit; }
  record(before, after, scope = null) {
    const patch = {frames: [], meta: [], layers: null, order: null, current: [before.current, after.current]}, a = new Map(before.ids.map((id, i) => [id, before.project.frames[i]])), b = new Map(after.ids.map((id, i) => [id, after.project.frames[i]])); let bytes = 0;
    for (const id of new Set([...a.keys(), ...b.keys()])) {
      const first = a.get(id), last = b.get(id); if (first === last) continue;
      if (!first || !last || first.width !== last.width || first.height !== last.height) { patch.frames.push({id, first, last}); bytes += ((first?.tiles.size || 0) + (last?.tiles.size || 0)) * 4096; }
      else {
        const tiles = [];
        for (const key of new Set([...first.tiles.keys(), ...last.tiles.keys()])) { const old = first.tiles.get(key), next = last.tiles.get(key); if (old === next) continue; if (old && next && old.every((v, i) => v === next[i])) continue; tiles.push([key, old, next]); bytes += (Number(!!old) + Number(!!next)) * 4096; }
        if (tiles.length) patch.frames.push({id, tiles});
      }
    }
    const oldLayers = before.project.layers || [], newLayers = after.project.layers || [];
    const layerChanged = oldLayers.length !== newLayers.length || oldLayers.some((layer, i) => {
      const next = newLayers[i];
      return !next || ['id', 'name', 'visible', 'locked', 'shared'].some(key => layer[key] !== next[key]) ||
        layer.frames.length !== next.frames.length || layer.frames.some((f, j) => f !== next.frames[j]);
    });
    if (layerChanged) patch.layers = [oldLayers, newLayers];
    for (const key of ['name', 'fps', 'width', 'height', 'activeLayerId']) if (before.project[key] !== after.project[key]) patch.meta.push([key, before.project[key], after.project[key]]);
    if (before.ids.length !== after.ids.length || before.ids.some((id, i) => after.ids[i] !== id)) patch.order = [before.ids.slice(), after.ids.slice()];
    if (!patch.frames.length && !patch.meta.length && !patch.layers && !patch.order) return false;
    this.entries = this.entries.filter(e => e.applied); this.redos = []; this.entries.push({patch, scope, applied: true, bytes});
    let total = this.entries.reduce((n, e) => n + e.bytes, 0); while (this.entries.length > 1 && (this.entries.length > this.limit || total > this.byteLimit)) total -= this.entries.shift().bytes;
    return true;
  }
  available(scope = null, redo = false) { return (redo ? this.redos : this.entries).some(e => (redo ? !e.applied : e.applied) && (scope === null || e.scope === scope)); }
  step(state, scope = null, redo = false) {
    const entry = (redo ? this.redos : this.entries).findLast(e => (redo ? !e.applied : e.applied) && (scope === null || e.scope === scope)); if (!entry) return null;
    const p = entry.patch, d = redo ? 1 : 0, result = {...state, project: {...state.project}, ids: state.ids.slice()}, frames = new Map(state.ids.map((id, i) => [id, state.project.frames[i]]));
    for (const f of p.frames) {
      if (f.tiles) { const old = frames.get(f.id); if (!old) continue; const frame = old.clone(); for (const [key, first, last] of f.tiles) { const tile = redo ? last : first; if (tile) frame.tiles.set(key, tile); else frame.tiles.delete(key); } frames.set(f.id, frame); }
      else { const frame = redo ? f.last : f.first; if (frame) frames.set(f.id, frame); else frames.delete(f.id); }
    }
    for (const [key, first, last] of p.meta) result.project[key] = redo ? last : first;
    if (p.layers) result.project.layers = p.layers[d].map(layer => ({...layer, frames: layer.frames.slice()}));
    result.ids = (p.order ? p.order[d] : result.ids).filter(id => frames.has(id)); for (const id of frames.keys()) if (!result.ids.includes(id)) result.ids.push(id);
    result.project.frames = result.ids.map(id => frames.get(id)); const active = scope ?? p.current[d]; result.current = result.ids.includes(active) ? active : result.ids[Math.max(0, state.ids.indexOf(state.current) - 1)] || result.ids[0];
    entry.applied = redo; if (redo) this.redos.splice(this.redos.indexOf(entry), 1); else this.redos.push(entry); return result;
  }
}
