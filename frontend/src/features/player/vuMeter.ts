/**
 * VU meter levels from the audio (FRONTEND_PLAN 5.3, ADR-068). The first time the deck opens in
 * full mode (a click, so the browser lets audio start), the audio element is routed through Web
 * Audio: element -> speakers, and element -> left / right analysers. If the audio context does
 * not start, nothing is routed, so playback is never at risk; the needles then stay at rest.
 */
type Meter = { left: AnalyserNode; right: AnalyserNode; buffer: Float32Array<ArrayBuffer> };

let meter: Meter | null = null;
let tried = false;

export async function startVuMeter(audio: HTMLMediaElement): Promise<void> {
  if (tried || typeof AudioContext === 'undefined') return;
  tried = true;
  try {
    const context = new AudioContext();
    await context.resume();
    if (context.state !== 'running') {
      await context.close();
      return;
    }
    // From here on the element plays through this context (a media element can be routed once).
    const source = context.createMediaElementSource(audio);
    source.connect(context.destination);
    const splitter = context.createChannelSplitter(2);
    source.connect(splitter);
    const analyser = () => Object.assign(context.createAnalyser(), { fftSize: 512 });
    const left = analyser();
    const right = analyser();
    splitter.connect(left, 0);
    splitter.connect(right, 1);
    meter = { left, right, buffer: new Float32Array(left.fftSize) };
  } catch {
    meter = null; // no meters; audio keeps playing as before
  }
}

/** Current left and right levels, 0-1. A mono track has no right channel: both use the left. */
export function readLevels(): [number, number] {
  if (!meter) return [0, 0];
  const left = level(meter.left, meter.buffer);
  const right = level(meter.right, meter.buffer);
  return [left, right === 0 ? left : right];
}

/** RMS of the latest samples, scaled so ordinary music swings the needle across the dial. */
function level(analyser: AnalyserNode, buffer: Float32Array<ArrayBuffer>): number {
  analyser.getFloatTimeDomainData(buffer);
  let sum = 0;
  for (const sample of buffer) sum += sample * sample;
  return Math.min(1, Math.sqrt(sum / buffer.length) * 2.5);
}
