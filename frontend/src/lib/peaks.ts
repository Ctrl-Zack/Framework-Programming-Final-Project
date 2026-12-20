export const PEAK_COUNT = 100;

export function peaksFromChannels(channels: readonly Float32Array[], count = PEAK_COUNT): number[] {
  const length = channels[0]?.length ?? 0;
  if (channels.length === 0 || length === 0) {
    return Array.from({ length: count }, () => 0);
  }

  const raw = new Float64Array(count);
  let globalMax = 0;

  for (let i = 0; i < count; i++) {
    const start = Math.floor((i * length) / count);
    const end = Math.max(start + 1, Math.floor(((i + 1) * length) / count));
    let bucketMax = 0;

    for (const channel of channels) {
      const limit = Math.min(end, channel.length);
      for (let j = start; j < limit; j++) {
        const amp = Math.abs(channel[j]!);
        if (amp > bucketMax) bucketMax = amp;
      }
    }

    raw[i] = bucketMax;
    if (bucketMax > globalMax) globalMax = bucketMax;
  }

  if (globalMax <= 0) {
    return Array.from({ length: count }, () => 0);
  }

  return Array.from(raw, (value) =>
    Math.min(100, Math.max(0, Math.round((value / globalMax) * 100))),
  );
}

type AudioContextCtor = new () => {
  decodeAudioData: (audioData: ArrayBuffer) => Promise<AudioBuffer>;
  close: () => Promise<void>;
};

export async function computeAudioPeaks(file: File): Promise<number[] | null> {
  const scope = globalThis as typeof globalThis & {
    AudioContext?: AudioContextCtor;
    webkitAudioContext?: AudioContextCtor;
  };
  const Ctor = scope.AudioContext ?? scope.webkitAudioContext;
  if (!Ctor) return null;

  let ctx: InstanceType<AudioContextCtor> | null = null;
  try {
    ctx = new Ctor();
    const buffer = await file.arrayBuffer();
    const decoded = await ctx.decodeAudioData(buffer);
    const channels: Float32Array[] = [];
    for (let c = 0; c < decoded.numberOfChannels; c++) {
      channels.push(decoded.getChannelData(c));
    }
    return peaksFromChannels(channels, PEAK_COUNT);
  } catch {
    return null;
  } finally {
    if (ctx) void ctx.close().catch(() => {});
  }
}
