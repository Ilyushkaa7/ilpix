import {frameFromWire, frameWire} from './raster.js';
import {fromProjectWire, projectWire, packProject, unpackProject, DEFAULT_SIZE} from './model.js';
import {selectObject, rotateFrame, rotatePart, resizeFrame} from './core.js';
import {syncAllFrames} from './layers.js';
import {encodeGif} from './gif.js';
self.onmessage = ({data: {id, task, data}}) => {
  try {
    let result;
    if (task === 'gif') { const p = fromProjectWire(data); result = new Blob(encodeGif(p.frames, p.fps, p.width, p.height, (done, total) => self.postMessage({id, progress: done / total})), {type: 'image/gif'}); }
    else if (task === 'export') result = JSON.stringify(packProject(fromProjectWire(data)));
    else if (task === 'import') { const p = unpackProject(JSON.parse(data)); if (p.width !== DEFAULT_SIZE) {
      p.frames = p.frames.map(f => resizeFrame(f, DEFAULT_SIZE));
      if (p.layers) p.layers.forEach(layer => { layer.frames = layer.frames.map(f => resizeFrame(f, DEFAULT_SIZE)); });
      p.width = p.height = DEFAULT_SIZE;
      if (p.layers) syncAllFrames(p);
    } result = projectWire(p); }
    else if (task === 'select') result = selectObject(frameFromWire(data.frame), data.x, data.y);
    else if (task === 'rotate') result = frameWire(rotateFrame(frameFromWire(data.frame), data.angle));
    else if (task === 'rotate-part') result = frameWire(rotatePart(frameFromWire(data.frame), data.angle));
    else if (task === 'migrate') { const p = fromProjectWire(data); p.frames = p.frames.map(f => resizeFrame(f, DEFAULT_SIZE));
      if (p.layers) p.layers.forEach(layer => { layer.frames = layer.frames.map(f => resizeFrame(f, DEFAULT_SIZE)); });
      p.width = p.height = DEFAULT_SIZE; if (p.layers) syncAllFrames(p);
      result = projectWire(p); }
    else throw new Error('Unknown task');
    self.postMessage({id, result});
  } catch (error) { self.postMessage({id, error: error.message}); }
};
