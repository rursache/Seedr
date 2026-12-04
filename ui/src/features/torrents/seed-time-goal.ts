function hours(value: number): string {
  return `${Math.round(value * 10) / 10}h`;
}

export function formatSeedTimeGoal(minHours: number, maxHours: number): string {
  const hasMin = minHours > 0;
  const hasMax = maxHours >= 0;
  if (hasMin && hasMax) return minHours === maxHours ? hours(minHours) : `${hours(minHours)} to ${hours(maxHours)}`;
  if (hasMin) return `at least ${hours(minHours)}`;
  if (hasMax) return `at most ${hours(maxHours)}`;
  return 'no limit';
}

export function seedTimeGoalInput(minHours: number, maxHours: number): string {
  if (minHours > 0) return String(minHours);
  if (maxHours >= 0) return String(maxHours);
  return '-1';
}

export function parseSeedTimeGoal(input: string): number | null | undefined {
  const value = Number(input.trim());
  if (input.trim() === '' || !Number.isFinite(value)) return undefined;
  if (value === -1) return -1;
  return value > 0 ? value : undefined;
}
