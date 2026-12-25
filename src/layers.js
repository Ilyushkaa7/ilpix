import {Raster} from './raster.js';

export const MAX_LAYERS = 12;
export const layerFrame = (layer, index) => layer.frames[layer.shared ? 0 : index];

// The first layer is a real, editable background shared by the whole animation.
// A moved object never punches a hole in this separate background.
export function ensureLayers(project) {
  if (!Array.isArray(project.layers) || !project.layers.length) {
    project.layers = [
      {id: 'background', name: 'Фон', shared: true, visible: true, locked: false, frames: [new Raster(project.width)]},
      {id: 'drawing', name: 'Рисунок', shared: false, visible: true, locked: false, frames: project.frames.map(frame => frame.clone())}
    ];
    project.activeLayerId = 'drawing';
  }
  if (!project.layers.some(layer => layer.id === project.activeLayerId)) project.activeLayerId = project.layers.at(-1).id;
  syncAllFrames(project);
  return project;
}

export function compositeFrame(project, index) {
  const visible = project.layers.filter(layer => layer.visible);
  if (!visible.length) return new Raster(project.width);
  const composite = layerFrame(visible[0], index).clone();
  for (let i = 1; i < visible.length; i++) {
    layerFrame(visible[i], index).forEach((value, x, y) => composite.set(x, y, value));
  }
  return composite.seal();
}
export function syncFrame(project, index) { project.frames[index] = compositeFrame(project, index); }
export function syncAllFrames(project) { for (let i = 0; i < project.frames.length; i++) syncFrame(project, i); }
export function insertLayerFrame(project, index, duplicate) {
  project.layers.forEach(layer => {
    if (!layer.shared) layer.frames.splice(index + 1, 0, duplicate ? layerFrame(layer, index).clone() : new Raster(project.width));
  });
  project.frames.splice(index + 1, 0, new Raster(project.width));
  syncFrame(project, index + 1);
}
export function removeLayerFrame(project, index) {
  project.layers.forEach(layer => { if (!layer.shared) layer.frames.splice(index, 1); });
  project.frames.splice(index, 1);
}
export function reorderLayerFrames(project, from, to) {
  project.layers.forEach(layer => {
    if (!layer.shared) layer.frames.splice(to, 0, layer.frames.splice(from, 1)[0]);
  });
}
