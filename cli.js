#!/usr/bin/env node
'use strict';
// clipboard-md: turn a folder of screenshots into Markdown image
// references with real pixel sizes, ready to paste into a README,
// issue, or pull request.
const fs = require('node:fs');
const { collect, describe, RENDERERS } = require('./src/markdown');

const HELP = `clipboard-md — images to Markdown, with sizes

Usage:
  clipboard-md [options] <file-or-dir> [...]

Options:
  --format <table|gallery|html>  Output style (default: table)
  --base <prefix>                Prefix every src (e.g. a raw-file URL)
  --recursive                    Descend into subdirectories
  --sort <name|size|area>        Sort order (default: name)
  --json                         Print rows as JSON instead of Markdown
  -o, --out <file>               Write to a file instead of stdout
  -h, --help                     Show this help

Examples:
  clipboard-md screenshots/
  clipboard-md --format gallery --recursive docs/img
  clipboard-md --base https://example.com/img shots/*.png
`;

function parseArgs(argv) {
  const opts = { format: 'table', base: '', recursive: false, sort: 'name', json: false, out: null, inputs: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a === '-h' || a === '--help') opts.help = true;
    else if (a === '--recursive') opts.recursive = true;
    else if (a === '--json') opts.json = true;
    else if (a === '--format') opts.format = argv[++i];
    else if (a === '--base') opts.base = argv[++i];
    else if (a === '--sort') opts.sort = argv[++i];
    else if (a === '-o' || a === '--out') opts.out = argv[++i];
    else if (a.startsWith('-')) throw new Error(`unknown option: ${a}`);
    else opts.inputs.push(a);
  }
  return opts;
}

function sortRows(rows, sort) {
  if (sort === 'size') rows.sort((a, b) => b.bytes - a.bytes);
  else if (sort === 'area') rows.sort((a, b) => (b.width * b.height || 0) - (a.width * a.height || 0));
  else if (sort !== 'name') throw new Error(`unknown sort: ${sort}`);
  return rows;
}

function main(argv) {
  const opts = parseArgs(argv);
  if (opts.help || opts.inputs.length === 0) {
    process.stdout.write(HELP);
    return opts.help ? 0 : 2;
  }
  if (!RENDERERS[opts.format]) throw new Error(`unknown format: ${opts.format}`);
  const files = collect(opts.inputs, { recursive: opts.recursive });
  if (files.length === 0) throw new Error('no image files found');
  const rows = sortRows(files.map((f) => describe(f, { base: opts.base })), opts.sort);
  const output = opts.json
    ? JSON.stringify(rows.map(({ file, ...rest }) => rest), null, 2) + '\n'
    : RENDERERS[opts.format](rows);
  if (opts.out) fs.writeFileSync(opts.out, output);
  else process.stdout.write(output);
  return 0;
}

if (require.main === module) {
  try {
    process.exitCode = main(process.argv.slice(2));
  } catch (err) {
    process.stderr.write(`clipboard-md: ${err.message}\n`);
    process.exitCode = 1;
  }
}

module.exports = { parseArgs, sortRows, main };
