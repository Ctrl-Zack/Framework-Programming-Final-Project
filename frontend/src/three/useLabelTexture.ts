import { use, useEffect, useState } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import type { CassetteStyle } from '@/api/types';
import { LruCache } from '@/lib/lru';

export type LabelInput = {
  coverUrl: string | null;
  title: string;
  artistName: string;
  color: string;
  style: CassetteStyle;
};

// Canvas size (FRONTEND_PLAN 4.4); the label in cassette.glb has the same 8:5 ratio.
const WIDTH = 1024;
const HEIGHT = 640;
// Where the label's window hole is on the canvas (from scripts/make-cassette.mjs): left blank.
const WINDOW = { left: 230, right: 794, top: 346, bottom: 550 };
const INK = '#15120e';
const PENCIL = '#4a4036';

// 48 labels at most; an evicted texture is freed on the GPU.
const cache = new LruCache<string, Promise<CanvasTexture>>(48, (texture) => {
  void texture.then((t) => t.dispose());
});

// Labels already drawn, by their promise: lets a changed label swap in without suspending.
const drawn = new WeakMap<Promise<CanvasTexture>, CanvasTexture>();

/** A promise marked the way React's use() reads it, so a drawn label is returned without a pause. */
type TrackedPromise = Promise<CanvasTexture> & { status?: 'fulfilled'; value?: CanvasTexture };

function labelPromise(key: string, input: LabelInput): Promise<CanvasTexture> {
  let texture = cache.get(key);
  if (!texture) {
    texture = makeLabelTexture(input);
    const promise: TrackedPromise = texture;
    void promise.then((t) => {
      drawn.set(promise, t);
      promise.status = 'fulfilled';
      promise.value = t;
    });
    cache.set(key, texture);
  }
  return texture;
}

/**
 * The label texture for a tape (FRONTEND_PLAN 4.4). Cached by every input, so a changed title or
 * colour draws a new label. The first label suspends until fonts and cover are loaded; after
 * that, a changed label keeps the previous one on screen until the new one is drawn, so typing a
 * mixtape title never blanks the tape (ADR-070).
 */
export function useLabelTexture(input: LabelInput): CanvasTexture {
  const key = JSON.stringify([
    input.coverUrl,
    input.title,
    input.artistName,
    input.color,
    input.style,
  ]);
  const promise = labelPromise(key, input);
  const ready = drawn.get(promise);
  const [previous, setPrevious] = useState<CanvasTexture | null>(null);
  const [, setDrawnKey] = useState('');
  // Remember the label on screen (the "state from the previous render" pattern).
  if (ready && ready !== previous) setPrevious(ready);
  useEffect(() => {
    if (ready) return;
    let live = true;
    void promise.then(() => live && setDrawnKey(key)); // re-render once the new label is drawn
    return () => {
      live = false;
    };
  }, [key, promise, ready]);
  // Keep the old label on screen while the new one is drawn; otherwise read it through use(),
  // which suspends only for the very first label (a suspended render must call use() again).
  if (!ready && previous) return previous;
  return use(promise);
}

async function makeLabelTexture(input: LabelInput): Promise<CanvasTexture> {
  const [cover] = await Promise.all([
    loadImage(input.coverUrl),
    // Text drawn before the font loads would use a fallback font forever.
    document.fonts.load('700 96px Caveat'),
    document.fonts.load("600 44px 'Bricolage Grotesque'"),
    document.fonts.load("condensed 700 120px 'Bricolage Grotesque'"),
  ]);
  const canvas = document.createElement('canvas');
  canvas.width = WIDTH;
  canvas.height = HEIGHT;
  drawLabel(canvas.getContext('2d')!, input, cover);

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace; // the canvas holds sRGB colours
  texture.flipY = false; // glTF UVs start at the top left
  texture.anisotropy = 4; // keeps text sharp when the tape is tilted
  return texture;
}

/** Same-origin cover (through the Vite proxy); `crossOrigin` keeps the canvas usable by WebGL. */
async function loadImage(url: string | null): Promise<HTMLImageElement | null> {
  if (!url) return null;
  const img = new Image();
  img.crossOrigin = 'anonymous';
  img.src = url;
  try {
    await img.decode();
    return img;
  } catch {
    return null; // no cover: the label shows a colour block instead
  }
}

/** Paper, cover, handwritten title, artist, side letter and a coloured stripe. */
function drawLabel(
  ctx: CanvasRenderingContext2D,
  input: LabelInput,
  cover: HTMLImageElement | null,
) {
  const metal = input.style === 'METAL';
  ctx.fillStyle = metal ? '#c9c4bb' : '#f2e9d8';
  ctx.fillRect(0, 0, WIDTH, HEIGHT);

  // Cover (square crop) or a block of the tape colour.
  if (cover) {
    const side = Math.min(cover.width, cover.height);
    const sx = (cover.width - side) / 2;
    const sy = (cover.height - side) / 2;
    ctx.drawImage(cover, sx, sy, side, side, 36, 36, 270, 270);
  } else {
    ctx.fillStyle = input.color;
    ctx.fillRect(36, 36, 270, 270);
  }

  // Ruled lines like a tape card, then the text on them.
  ctx.strokeStyle = 'rgba(90, 70, 50, 0.35)';
  ctx.lineWidth = 3;
  for (const y of [180, 262]) {
    ctx.beginPath();
    ctx.moveTo(336, y);
    ctx.lineTo(988, y);
    ctx.stroke();
  }
  ctx.fillStyle = INK;
  fitText(ctx, input.title, 'Caveat', '700', 110, 56, 652, 336, 165);
  ctx.fillStyle = PENCIL;
  fitText(ctx, input.artistName, "'Bricolage Grotesque'", '600', 44, 30, 652, 336, 245);

  // Side letter left of the window and the brand on the right, printed in the condensed width
  // of the UI font (ADR-076).
  ctx.textAlign = 'center';
  ctx.fillStyle = INK;
  ctx.font = "condensed 700 120px 'Bricolage Grotesque'";
  ctx.fillText('A', WINDOW.left / 2, 500);
  ctx.fillStyle = PENCIL;
  ctx.font = "condensed 700 36px 'Bricolage Grotesque'";
  ctx.fillText('RITMO', (WINDOW.right + WIDTH) / 2, 470);
  ctx.textAlign = 'start';

  // Stripe along the bottom: the tape colour, or brushed metal for METAL.
  if (metal) {
    const steel = ctx.createLinearGradient(0, 580, 0, 624);
    steel.addColorStop(0, '#e8e8e8');
    steel.addColorStop(0.5, '#8d8d8d');
    steel.addColorStop(1, '#d6d6d6');
    ctx.fillStyle = steel;
  } else {
    ctx.fillStyle = input.color;
  }
  ctx.fillRect(0, 580, WIDTH, 44);
}

/** Writes one line, shrinking the font down to `min`, then cutting with an ellipsis. */
function fitText(
  ctx: CanvasRenderingContext2D,
  text: string,
  family: string,
  weight: string,
  max: number,
  min: number,
  width: number,
  x: number,
  y: number,
) {
  let size = max;
  ctx.font = `${weight} ${size}px ${family}`;
  while (size > min && ctx.measureText(text).width > width) {
    size -= 4;
    ctx.font = `${weight} ${size}px ${family}`;
  }
  let line = text;
  while (line.length > 1 && ctx.measureText(line).width > width) line = `${line.slice(0, -2)}…`;
  ctx.fillText(line, x, y);
}
