import { lazy, Suspense, useState, type CSSProperties } from 'react';
import { GlassButton } from '@/components/glass/GlassButton';
import { GlassSegmented } from '@/components/glass/GlassSegmented';
import { GlassSlider } from '@/components/glass/GlassSlider';
import { GlassSwitch } from '@/components/glass/GlassSwitch';
import { engine } from '@/vendor/liquidglass/components.js';

const TapeView = lazy(() => import('@/three/TapeView'));

// The planned background (FRONTEND_ITERATIVE 4.5): the dark base with faint cool light.
const backdrop: CSSProperties = {
  backgroundColor: '#0f1115',
  backgroundImage: [
    'radial-gradient(40% 60% at 20% 30%, rgb(108 140 190 / 0.35), transparent 70%)',
    'radial-gradient(35% 50% at 80% 70%, rgb(90 110 160 / 0.30), transparent 70%)',
    'radial-gradient(30% 40% at 60% 15%, rgb(120 100 170 / 0.20), transparent 70%)',
  ].join(','),
};

// Test pattern: straight stripes make any bend at the glass rim easy to see.
const stripes: CSSProperties = {
  backgroundImage:
    'repeating-linear-gradient(100deg, rgb(108 180 238 / 0.55) 0 6px, transparent 6px 22px)',
};

const RANGES = [
  { value: '7', label: '7 days' },
  { value: '30', label: '30 days' },
  { value: '90', label: '90 days' },
];

/**
 * Liquid glass test page (development only, /dev/glass): every wrapper over a test background,
 * for checks in each browser (R0 spike, R1). Not linked from the app and not in the production
 * build. The theme is the app's (index.css).
 */
export default function GlassSpikePage() {
  const [range, setRange] = useState('30');
  const [presses, setPresses] = useState(0);
  const [lite, setLite] = useState(false);
  const [volume, setVolume] = useState(60);
  return (
    <div className="flex flex-col gap-8">
      <h1 className="text-3xl">Liquid glass spike</h1>
      <p className="text-muted">
        Engine: <span data-testid="engine">{engine}</span>
      </p>

      <section
        data-lg-backdrop=""
        style={backdrop}
        aria-label="Over the background"
        className="relative flex flex-wrap items-center gap-6 rounded-3xl p-10"
      >
        <GlassButton onClick={() => setPresses((n) => n + 1)}>Play</GlassButton>
        <GlassButton disabled>Disabled</GlassButton>
        <GlassSegmented label="Chart range" options={RANGES} value={range} onChange={setRange} />
        <p>
          Pressed <span data-testid="presses">{presses}</span> times; range{' '}
          <span data-testid="range">{range}</span>
        </p>
        <button type="button" className="underline" onClick={() => setRange('90')}>
          Set 90 from outside
        </button>
      </section>

      <section
        aria-label="Over the app background"
        className="glass flex max-w-md flex-col gap-4 rounded-3xl p-6"
      >
        <GlassSwitch
          label="Lite mode"
          hint="2D tapes instead of 3D"
          checked={lite}
          onChange={setLite}
        />
        <GlassSlider label="Volume" value={volume} onChange={setVolume} />
        <p>
          Lite <span data-testid="lite">{String(lite)}</span>, volume{' '}
          <span data-testid="volume">{volume}</span>
        </p>
      </section>

      <section
        data-lg-backdrop=""
        style={{ ...backdrop, ...stripes }}
        aria-label="Over stripes"
        className="relative flex items-center gap-6 rounded-3xl p-10"
      >
        <GlassButton>Bent stripes</GlassButton>
        <GlassSegmented label="Test" options={RANGES} value="30" onChange={() => {}} />
      </section>

      <section
        aria-label="Over a 3D tape"
        className="relative h-72 rounded-3xl border border-shelf-line"
      >
        <Suspense fallback={null}>
          <TapeView
            className="absolute inset-0"
            color="#2E86AB"
            style="CLEAR"
            label={{ coverUrl: null, title: 'Glass test', artistName: 'Spike' }}
          />
        </Suspense>
        {/* No backdrop marked here: Chromium bends what is behind (the canvas); others frost. */}
        <div className="absolute inset-x-0 bottom-6 flex justify-center">
          <GlassButton>Over the tape</GlassButton>
        </div>
      </section>
    </div>
  );
}
