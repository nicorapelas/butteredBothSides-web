#!/usr/bin/env node
// Packs the 16/32/48 PNG favicons into public/favicon.ico (ICO files may embed PNG data directly).
// Run after generate-png-icons.js: node scripts/generate-favicon-ico.js

const fs = require('fs');
const path = require('path');

const publicDir = path.join(__dirname, '..', 'public');
const sizes = [16, 32, 48];
const images = sizes.map((size) => fs.readFileSync(path.join(publicDir, `favicon-${size}x${size}.png`)));

const header = Buffer.alloc(6);
header.writeUInt16LE(0, 0);
header.writeUInt16LE(1, 2);
header.writeUInt16LE(images.length, 4);

let offset = header.length + 16 * images.length;
const entries = images.map((png, i) => {
  const entry = Buffer.alloc(16);
  entry.writeUInt8(sizes[i] % 256, 0);
  entry.writeUInt8(sizes[i] % 256, 1);
  entry.writeUInt8(0, 2);
  entry.writeUInt8(0, 3);
  entry.writeUInt16LE(1, 4);
  entry.writeUInt16LE(32, 6);
  entry.writeUInt32LE(png.length, 8);
  entry.writeUInt32LE(offset, 12);
  offset += png.length;
  return entry;
});

fs.writeFileSync(path.join(publicDir, 'favicon.ico'), Buffer.concat([header, ...entries, ...images]));
console.log(`Wrote public/favicon.ico (${sizes.join(', ')} px)`);
