// Keeps the top-left width x height of a PNG (the phone frame), in place.
const fs = require('fs');
const { PNG } = require('pngjs');
const [file, width, height] = [process.argv[2], Number(process.argv[3]), Number(process.argv[4])];
const from = PNG.sync.read(fs.readFileSync(file));
if (from.width < width || from.height < height) {
  throw new Error(`${file} is ${from.width}x${from.height}, smaller than ${width}x${height}`);
}
const to = new PNG({ width, height });
PNG.bitblt(from, to, 0, 0, width, height, 0, 0);
fs.writeFileSync(file, PNG.sync.write(to));
