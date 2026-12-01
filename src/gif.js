// GIF89a with a global palette, transparency, looping and dictionary LZW.
// Bytes are emitted in bounded chunks rather than a giant array of JS numbers.
class Bytes {
  constructor() { this.chunks = []; this.buffer = new Uint8Array(65536); this.length = 0; }
  byte(v) { if (this.length === this.buffer.length) { this.chunks.push(this.buffer); this.buffer = new Uint8Array(65536); this.length = 0; } this.buffer[this.length++] = v; }
  put(...values) { for (const v of values) this.byte(v); }
  word(n) { this.put(n & 255, n >>> 8 & 255); }
  text(s) { for (const c of s) this.byte(c.charCodeAt(0)); }
  finish() { return [...this.chunks, this.buffer.slice(0, this.length)]; }
}
export function encodeGif(frames, fps, width = frames[0]?.width, height = frames[0]?.height, progress = () => {}) {
  if (!frames.length || frames.some(f => f.width !== width || f.height !== height) || !Number.isFinite(fps) || fps <= 0) throw new Error('Invalid animation');
  const colors = new Set();
  outer: for (const frame of frames) { for (const data of frame.tiles.values()) for (const value of data) if (value) { colors.add(value); if (colors.size > 255) break outer; } }
  const exact = colors.size <= 255, map = new Map(), palette = [[0, 0, 0]];
  if (exact) for (const c of colors) { map.set(c, palette.length); palette.push([c & 255, c >>> 8 & 255, c >>> 16 & 255]); }
  else for (let r = 0; r < 6; r++) for (let g = 0; g < 7; g++) for (let b = 0; b < 6; b++) palette.push([Math.round(r * 255 / 5), Math.round(g * 255 / 6), Math.round(b * 255 / 5)]);
  const writer = new Bytes(); writer.text('GIF89a'); writer.word(width); writer.word(height); writer.put(0xf7, 0, 0);
  for (let i = 0; i < 256; i++) writer.put(...(palette[i] || [0, 0, 0])); writer.put(0x21, 0xff, 11); writer.text('NETSCAPE2.0'); writer.put(3, 1, 0, 0, 0);
  const indices = new Uint8Array(width * height), quantized = new Map();
  const index = c => { if (!c) return 0; if (exact) return map.get(c); if (!quantized.has(c)) quantized.set(c, 1 + Math.round((c & 255) * 5 / 255) * 42 + Math.round((c >>> 8 & 255) * 6 / 255) * 6 + Math.round((c >>> 16 & 255) * 5 / 255)); return quantized.get(c); };
  let totalDelay = 0;
  frames.forEach((frame, n) => {
    indices.fill(0); frame.forEach((c, x, y) => { indices[y * width + x] = index(c); });
    const delay = Math.max(1, Math.round((n + 1) * 100 / fps) - totalDelay); totalDelay += delay;
    writer.put(0x21, 0xf9, 4, 9); writer.word(delay); writer.put(0, 0, 0x2c); writer.word(0); writer.word(0); writer.word(width); writer.word(height); writer.put(0, 8);
    const block = []; let bits = 0, bitCount = 0, codeWidth = 9, next = 258, dictionary = new Map();
    const output = code => { bits |= code << bitCount; bitCount += codeWidth; while (bitCount >= 8) { block.push(bits & 255); bits >>>= 8; bitCount -= 8; if (block.length === 255) { writer.byte(255); writer.put(...block); block.length = 0; } } };
    output(256); let prefix = indices[0];
    for (let i = 1; i < indices.length; i++) {
      const suffix = indices[i], key = prefix * 256 + suffix, found = dictionary.get(key);
      if (found !== undefined) prefix = found;
      else { output(prefix); if (next < 4096) { dictionary.set(key, next++); if (next > 1 << codeWidth && codeWidth < 12) codeWidth++; } else { output(256); dictionary.clear(); codeWidth = 9; next = 258; } prefix = suffix; }
    }
    output(prefix); if (next === 1 << codeWidth && codeWidth < 12) codeWidth++; output(257);
    if (bitCount) block.push(bits & 255); if (block.length) { writer.byte(block.length); writer.put(...block); } writer.byte(0); progress(n + 1, frames.length);
  }); writer.byte(0x3b); return writer.finish();
}
