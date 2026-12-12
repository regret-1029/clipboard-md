# clipboard-md

Turn a folder of screenshots into Markdown image references with real
pixel sizes — ready to paste into a README, issue, or pull request.
Zero dependencies; dimensions are read straight from each file's
header, nothing is decoded.

## Usage

```sh
node cli.js screenshots/
```

```markdown
| Image | Size | File |
| --- | --- | --- |
| ![1 cover](screenshots/1-cover.jpg) | 1280×800 | `screenshots/1-cover.jpg` |
| ![2 map](screenshots/2-map.jpg) | 1280×800 | `screenshots/2-map.jpg` |
```

Other styles:

```sh
node cli.js --format gallery docs/img      # plain ![alt](src) blocks
node cli.js --format html shots/*.png      # <img> tags with width/height
node cli.js --recursive --sort area img/   # descend, biggest first
node cli.js --base https://example.com/img shots/
node cli.js --json shots/                  # rows as JSON
node cli.js -o GALLERY.md screenshots/     # write to a file
```

Alt text comes from the filename (`my-screenshot_01.png` →
`my screenshot 01`), so name files the way you want them described.

## Supported formats

PNG, JPEG, GIF, WebP (VP8 / VP8L / VP8X), BMP, and SVG
(`width`/`height` attributes or `viewBox`). Unknown or truncated
files still get a row, with size `unknown`, instead of failing the
whole run.

## Why

Pasting screenshots into Markdown by hand means typing paths and
guessing sizes, and `<img>` tags without `width`/`height` make pages
jump while loading. This reads the true size from the header bytes
and writes the reference for you.

## Tests

```sh
node --test
```

10 tests: header parsing for every format, renderers, and an
end-to-end directory run. Node 18+.

## License

MIT
