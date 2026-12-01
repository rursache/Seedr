const DRIFT_MIN = 0.85;
const DRIFT_RANGE = 0.3;

export class SpeedModel {
  private rateKBs = 0;

  constructor(private minRate: number, private maxRate: number) {}

  get current(): number {
    return this.rateKBs;
  }

  setBounds(minRate: number, maxRate: number): void {
    this.minRate = minRate;
    this.maxRate = maxRate;
  }

  pick(): number {
    this.rateKBs = this.maxRate <= this.minRate
      ? this.minRate
      : this.minRate + Math.random() * (this.maxRate - this.minRate);
    return this.rateKBs;
  }

  drift(): number | null {
    if (this.maxRate <= this.minRate) {
      this.rateKBs = this.minRate;
      return null;
    }

    const factor = DRIFT_MIN + Math.random() * DRIFT_RANGE;
    this.rateKBs = Math.max(this.minRate, Math.min(this.maxRate, this.rateKBs * factor));
    return this.rateKBs;
  }
}
