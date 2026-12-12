'use strict';
// Read pixel dimensions straight from image headers. No dependencies,
// no decoding: each format stores its size in a fixed place near the
// start of the file, so a few dozen bytes are enough.

function pngSize(b) {
  if (b.length < 24 || b.toString('ascii', 12, 16) !== 'IHDR') return null;
  return { width: b.readUInt32BE(16), height: b.readUInt32BE(20), format: 'png' };
}

function gifSize(b) {
  if (b.length < 10) return null;
  return { width: b.readUInt16LE(6), height: b.readUInt16LE(8), format: 'gif' };
}

function bmpSize(b) {
  if (b.length < 26) return null;
  const width = b.readInt32LE(18);
  const height = Math.abs(b.readInt32LE(22));
  return width > 0 && height > 0 ? { width, height, format: 'bmp' } : null;
}

function jpegSize(b) {
  let off = 2; // skip SOI
  while (off + 9 < b.length) {
    if (b[off] !== 0xff) return null;
    const marker = b[off + 1];
    const len = b.readUInt16BE(off + 2);
    // SOF0..SOF15 except DHT(C4), JPG(C8), DAC(CC) carry the frame size.
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { width: b.readUInt16BE(off + 7), height: b.readUInt16BE(off + 5), format: 'jpeg' };
    }
    if (len < 2) return null;
    off += 2 + len;
  }
  return null;
}

function webpSize(b) {
  if (b.length < 30 || b.toString('ascii', 8, 12) !== 'WEBP') return null;
  const kind = b.toString('ascii', 12, 16);
  if (kind === 'VP8X') {
    const w = 1 + (b[24] | (b[25] << 8) | (b[26] << 16));
    const h = 1 + (b[27] | (b[28] << 8) | (b[29] << 16));
    return { width: w, height: h, format: 'webp' };
  }
  if (kind === 'VP8L') {
    const bits = b.readUInt32LE(21);
    return { width: 1 + (bits & 0x3fff), height: 1 + ((bits >> 14) & 0x3fff), format: 'webp' };
  }
  if (kind === 'VP8 ') {
    return { width: b.readUInt16LE(26) & 0x3fff, height: b.readUInt16LE(28) & 0x3fff, format: 'webp' };
  }
  return null;
}

function svgSize(b) {
  const text = b.toString('utf8', 0, Math.min(b.length, 4096));
  const tag = text.match(/<svg\b[^>]*>/i);
  if (!tag) return null;
  const attr = (name) => {
    const m = tag[0].match(new RegExp(name + '\\s*=\\s*"([\\d.]+)(?:px)?"', 'i'));
    return m ? Math.round(parseFloat(m[1])) : null;
  };
  let width = attr('width');
  let height = attr('height');
  if (!width || !height) {
    const vb = tag[0].match(/viewBox\s*=\s*"([\d.\s-]+)"/i);
    if (vb) {
      const parts = vb[1].trim().split(/\s+/).map(Number);
      if (parts.length === 4) { width = width || Math.round(parts[2]); height = height || Math.round(parts[3]); }
    }
  }
  return width && height ? { width, height, format: 'svg' } : null;
}

const SIGNATURES = [
  { test: (b) => b.length > 8 && b[0] === 0x89 && b[1] === 0x50 && b[2] === 0x4e && b[3] === 0x47, read: pngSize },
  { test: (b) => b.length > 2 && b[0] === 0xff && b[1] === 0xd8, read: jpegSize },
  { test: (b) => b.toString('ascii', 0, 3) === 'GIF', read: gifSize },
  { test: (b) => b.toString('ascii', 0, 4) === 'RIFF', read: webpSize },
  { test: (b) => b.toString('ascii', 0, 2) === 'BM', read: bmpSize },
];

function imageSize(buffer) {
  if (!Buffer.isBuffer(buffer) || buffer.length === 0) return null;
  for (const sig of SIGNATURES) {
    if (sig.test(buffer)) {
      const size = sig.read(buffer);
      if (size && size.width > 0 && size.height > 0) return size;
      return null;
    }
  }
  return svgSize(buffer);
}

module.exports = { imageSize };
