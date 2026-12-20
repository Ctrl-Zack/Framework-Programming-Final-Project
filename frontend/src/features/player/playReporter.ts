export const COUNT_THRESHOLD_SEC = 30;
const MAX_STEP_SEC = 1.5;
const GRANULARITY_SEC = 0.25;

export class PlayReporter {
  private listened = 0;
  private lastTime: number | null = null;
  private reported = false;
  private readonly report: (listenedSec: number) => void;

  constructor(report: (listenedSec: number) => void) {
    this.report = report;
  }

  reset(): void {
    this.listened = 0;
    this.lastTime = null;
    this.reported = false;
  }

  seeked(): void {
    this.lastTime = null;
  }

  update(currentTime: number, mediaDurationSec: number): void {
    if (this.lastTime !== null) {
      const step = currentTime - this.lastTime;
      if (step > 0 && step < MAX_STEP_SEC) this.listened += step;
    }
    this.lastTime = currentTime;

    const needed = Math.min(COUNT_THRESHOLD_SEC, mediaDurationSec) - GRANULARITY_SEC;
    if (!this.reported && mediaDurationSec > 0 && this.listened >= needed) {
      this.reported = true;
      this.report(Math.ceil(this.listened));
    }
  }

  get listenedSec(): number {
    return this.listened;
  }
}
