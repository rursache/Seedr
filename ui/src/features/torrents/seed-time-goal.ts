export function formatSeedTimeGoal(target: number | null): string {
  return target === null ? 'none' : `${Math.round(target * 10) / 10}h`;
}

export function seedTimeGoalInput(target: number | null): string {
  return target === null ? '-1' : String(Math.round(target * 10) / 10);
}

export function parseSeedTimeGoal(input: string): number | null | undefined {
  const value = Number(input.trim());
  if (input.trim() === '' || !Number.isFinite(value)) return undefined;
  if (value === -1) return -1;
  return value > 0 ? value : undefined;
}
