'use strict';
const fs = require('node:fs');
const path = require('node:path');
const { imageSize } = require('./dimensions');

const IMAGE_EXT = new Set(['.png', '.jpg', '.jpeg', '.gif', '.webp', '.bmp', '.svg']);

function isImageName(name) {
  return IMAGE_EXT.has(path.extname(name).toLowerCase());
}

// "my-screenshot_01.png" -> "my screenshot 01"
function altFromName(name) {
  return path.basename(name, path.extname(name)).replace(/[-_]+/g, ' ').trim() || 'image';
}

function collect(inputs, { recursive = false } = {}) {
  const files = [];
  const walk = (p) => {
    const stat = fs.statSync(p);
    if (stat.isDirectory()) {
      for (const entry of fs.readdirSync(p).sort()) {
        const child = path.join(p, entry);
        if (fs.statSync(child).isDirectory()) {
          if (recursive) walk(child);
        } else if (isImageName(entry)) {
          files.push(child);
        }
      }
    } else if (isImageName(p)) {
      files.push(p);
    }
  };
  for (const input of inputs) walk(input);
  return files;
}

function describe(file, { base = '', relativeTo = process.cwd() } = {}) {
  const head = Buffer.alloc(65536);
  const fd = fs.openSync(file, 'r');
  let read = 0;
  try { read = fs.readSync(fd, head, 0, head.length, 0); } finally { fs.closeSync(fd); }
  const size = imageSize(head.subarray(0, read));
  const rel = path.relative(relativeTo, path.resolve(file)).split(path.sep).join('/');
  const src = base ? base.replace(/\/?$/, '/') + rel : rel;
  return {
    file,
    src,
    alt: altFromName(file),
    width: size ? size.width : null,
    height: size ? size.height : null,
    format: size ? size.format : null,
    bytes: fs.statSync(file).size,
  };
}

function escapeCell(text) {
  return String(text).replace(/\|/g, '\\|');
}

function toTable(rows) {
  const lines = ['| Image | Size | File |', '| --- | --- | --- |'];
  for (const r of rows) {
    const dims = r.width ? `${r.width}×${r.height}` : 'unknown';
    lines.push(`| ![${escapeCell(r.alt)}](${r.src}) | ${dims} | \`${escapeCell(r.src)}\` |`);
  }
  return lines.join('\n') + '\n';
}

function toGallery(rows) {
  return rows.map((r) => `![${r.alt}](${r.src})`).join('\n\n') + '\n';
}

function toHtml(rows) {
  return rows.map((r) => {
    const dims = r.width ? ` width="${r.width}" height="${r.height}"` : '';
    return `<img src="${r.src}" alt="${r.alt}"${dims}>`;
  }).join('\n') + '\n';
}

const RENDERERS = { table: toTable, gallery: toGallery, html: toHtml };

module.exports = { IMAGE_EXT, isImageName, altFromName, collect, describe, toTable, toGallery, toHtml, RENDERERS };
