/** A play counts after 30 s of listening, or the whole track if it is shorter (US-04). */
export const COUNT_THRESHOLD_SEC = 30;
/** `timeupdate` fires about every 250 ms; a bigger jump between two events is a seek, not listening. */
const MAX_STEP_SEC = 1.5;
/** The last `timeupdate` before the end can be up to ~250 ms short of the duration. */
const GRANULARITY_SEC = 0.25;

/**
 * Measures real listening time of one track start and calls `report` once when the threshold is
 * reached. Seeking never counts: only small forward steps between two time updates are added.
 */
export class PlayReporter {
  private listened = 0;
  private lastTime: number | null = null;
  private reported = false;
  private readonly report: (listenedSec: number) => void;

  constructor(report: (listenedSec: number) => void) {
    this.report = report;
  }

  /** A track (or the same track again) starts from the beginning. */
  reset(): void {
    this.listened = 0;
    this.lastTime = null;
    this.reported = false;
  }

  /** The user seeked: the next step must not be counted. */
  seeked(): void {
    this.lastTime = null;
  }

  /** Called on every `timeupdate` (and once more on `ended`) with the audio's real duration. */
  update(currentTime: number, mediaDurationSec: number): void {
    if (this.lastTime !== null) {
      const step = currentTime - this.lastTime;
      if (step > 0 && step < MAX_STEP_SEC) this.listened += step;
    }
    this.lastTime = currentTime;

    const needed = Math.min(COUNT_THRESHOLD_SEC, mediaDurationSec) - GRANULARITY_SEC;
    if (!this.reported && mediaDurationSec > 0 && this.listened >= needed) {
      this.reported = true;
      // Whole seconds, rounded up, so 29.8 s of listening reports 30 (the API wants an integer).
      this.report(Math.ceil(this.listened));
    }
  }

  /** Listened seconds so far (for tests and debugging). */
  get listenedSec(): number {
    return this.listened;
  }
}
