export function formatRatio(uploaded: number, size: number): string {
  return size > 0 ? (uploaded / size).toFixed(2) : '--';
}

export function formatRatioGoal(target: number | null): string {
  return target === null ? 'unlimited' : target.toFixed(2);
}

export function ratioGoalInput(target: number | null): string {
  return target === null ? '-1' : String(Math.round(target * 100) / 100);
}

export function parseRatioGoal(input: string): number | null | undefined {
  const value = Number(input.trim());
  if (input.trim() === '' || !Number.isFinite(value)) return undefined;
  if (value === -1) return -1;
  return value > 0 ? value : undefined;
}
