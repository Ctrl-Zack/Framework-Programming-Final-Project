/**
 * Writes the files used in the demo video (docs/DEMO_SCRIPT.md) to backend/demo-files/:
 * synthetic sine tones and plain colour images only, no real recordings or photos
 * (SECURITY_COMPLIANCE sections 4-5). Run with `pnpm demo:files`; the folder is git-ignored.
 */
import { mkdir, writeFile } from 'fs/promises';
import { join } from 'path';
import { makePng, makeWav } from '../test/fixtures/make-fixtures';

const OUT = join(process.cwd(), 'demo-files');

// name, content
const FILES: [string, () => Buffer | Promise<Buffer>][] = [
  // Accepted uploads.
  ['cover-640.png', () => makePng(640, 640, '#1b998b')],
  ['avatar.png', () => makePng(300, 300, '#f2b33d')],
  ['Morning Signal.wav', () => makeWav(40, 330)],
  ['Evening Signal.wav', () => makeWav(35, 392)],
  ['Night Signal.wav', () => makeWav(45, 262)],
  ['Replacement Take.wav', () => makeWav(30, 523)],
  // Refused by the server checks (upload validation scene).
  ['cover-too-small.png', () => makePng(300, 300, '#e4572e')], // under 500x500
  ['cover-wide.png', () => makePng(1000, 500, '#2e86ab')], // aspect ratio 2:1
  ['too-short.wav', () => makeWav(2, 440)], // under 5 s
  [
    'not-really-audio.wav',
    () => Buffer.from('This is a text file with a .wav name.\n'),
  ], // signature check
];

async function main() {
  await mkdir(OUT, { recursive: true });
  for (const [name, make] of FILES)
    await writeFile(join(OUT, name), await make());
  console.log(`Wrote ${FILES.length} demo files to ${OUT}`);
}

void main();
