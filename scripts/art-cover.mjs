#!/usr/bin/env node

/**
 * Renders a piece's art.svg to the cover.png beside it: the picture /art lists it by and the
 * image a shared link shows. Run it by hand when a piece's art.svg changes; the result is
 * committed. Once a piece has a photo of the real sheet, the photo can be its cover instead.
 *
 *   node scripts/art-cover.mjs maelstrom
 */

import { readFileSync, writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { Resvg } from '@resvg/resvg-js';

const WIDTH = 1600; // the /art index shows covers at 575px, so this covers 2x screens with room to spare

const piece = process.argv[2];
if (!piece) throw new Error('usage: node scripts/art-cover.mjs <piece>');
const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'src', 'content', 'art', piece);

const png = new Resvg(readFileSync(join(dir, 'art.svg'), 'utf8'), {
  fitTo: { mode: 'width', value: WIDTH },
  background: '#ffffff', // the paper
}).render().asPng();

writeFileSync(join(dir, 'cover.png'), png);
console.log(`${piece}/cover.png: ${WIDTH}px wide, ${(png.length / 1024).toFixed(0)} KB`);
