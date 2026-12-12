'use strict';
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { imageSize } = require('../src/dimensions');
const { altFromName, toTable, toGallery, toHtml } = require('../src/markdown');
const { parseArgs, main } = require('../cli');

function png(width, height) {
  const b = Buffer.alloc(24);
  Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]).copy(b);
  b.writeUInt32BE(13, 8);
  b.write('IHDR', 12, 'ascii');
  b.writeUInt32BE(width, 16);
  b.writeUInt32BE(height, 20);
  return b;
}

test('png dimensions', () => {
  assert.deepEqual(imageSize(png(1280, 800)), { width: 1280, height: 800, format: 'png' });
});

test('gif dimensions', () => {
  const b = Buffer.alloc(10);
  b.write('GIF89a', 0, 'ascii');
  b.writeUInt16LE(320, 6);
  b.writeUInt16LE(240, 8);
  assert.deepEqual(imageSize(b), { width: 320, height: 240, format: 'gif' });
});

test('jpeg dimensions skip APP segments', () => {
  const app = Buffer.alloc(18);
  app[0] = 0xff; app[1] = 0xe0; app.writeUInt16BE(16, 2);
  const sof = Buffer.alloc(11);
  sof[0] = 0xff; sof[1] = 0xc0; sof.writeUInt16BE(9, 2);
  sof[4] = 8; sof.writeUInt16BE(600, 5); sof.writeUInt16BE(800, 7);
  const b = Buffer.concat([Buffer.from([0xff, 0xd8]), app, sof]);
  assert.deepEqual(imageSize(b), { width: 800, height: 600, format: 'jpeg' });
});

test('webp VP8X dimensions', () => {
  const b = Buffer.alloc(30);
  b.write('RIFF', 0, 'ascii'); b.write('WEBP', 8, 'ascii'); b.write('VP8X', 12, 'ascii');
  b[24] = 0xff; b[25] = 0x03; // width-1 = 1023
  b[27] = 0xff; b[28] = 0x02; // height-1 = 767
  assert.deepEqual(imageSize(b), { width: 1024, height: 768, format: 'webp' });
});

test('svg viewBox dimensions', () => {
  const b = Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 640 360"></svg>');
  assert.deepEqual(imageSize(b), { width: 640, height: 360, format: 'svg' });
});

test('non-image returns null', () => {
  assert.equal(imageSize(Buffer.from('hello world, not an image')), null);
  assert.equal(imageSize(Buffer.alloc(0)), null);
});

test('alt text from filename', () => {
  assert.equal(altFromName('my-screenshot_01.png'), 'my screenshot 01');
});

test('renderers', () => {
  const rows = [{ src: 'shots/a.png', alt: 'a', width: 10, height: 20, bytes: 5 }];
  assert.match(toTable(rows), /\| !\[a\]\(shots\/a\.png\) \| 10×20 \|/);
  assert.equal(toGallery(rows), '![a](shots/a.png)\n');
  assert.equal(toHtml(rows), '<img src="shots/a.png" alt="a" width="10" height="20">\n');
});

test('cli writes a table for a directory', () => {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'clipboard-md-'));
  fs.writeFileSync(path.join(dir, 'cover-shot.png'), png(1280, 800));
  fs.writeFileSync(path.join(dir, 'notes.txt'), 'ignore me');
  const out = path.join(dir, 'out.md');
  assert.equal(main(['-o', out, dir]), 0);
  const text = fs.readFileSync(out, 'utf8');
  assert.match(text, /cover shot/);
  assert.match(text, /1280×800/);
  assert.doesNotMatch(text, /notes/);
});

test('parseArgs rejects unknown options via main error path', () => {
  assert.throws(() => parseArgs(['--nope']), /unknown option/);
});
