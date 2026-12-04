import type { AppConfig } from '@/types';

export function validatePort(value: number | '' | null | undefined): string | null {
  if (value === null || value === undefined || (value as unknown) === '') return null;
  if (!Number.isInteger(value) || (value as number) < 1 || (value as number) > 65535) {
    return 'Must be between 1 and 65535';
  }
  return null;
}

export function validateUploadRates(minRate: number, maxRate: number): string | null {
  if (minRate < 0 || maxRate < 0) return 'Upload rates must be positive';
  if (minRate > maxRate) return 'Min upload rate is higher than max';
  return null;
}

export function validateSimultaneousSeed(value: number): string | null {
  if (value !== -1 && (!Number.isInteger(value) || value < 1)) return 'Must be -1 (all) or at least 1';
  return null;
}

export function validateRotationInterval(value: number, simultaneousSeed: number): string | null {
  if (simultaneousSeed === -1) return null;
  if (!Number.isInteger(value) || value < 1 || value > 999999) {
    return 'Must be between 1 and 999999 minutes';
  }
  return null;
}

export function validateRatioRange(min: number, max: number): string | null {
  if (min === -1 && max === -1) return null;
  if (min <= 0 || max <= 0) return 'Both must be -1 (unlimited) or positive numbers';
  if (min > max) return 'Min ratio is higher than max';
  return null;
}

export function validateSeedTimes(minHours: number, maxHours: number): string | null {
  const isOff = (v: number) => v === -1;
  const isValid = (v: number) => typeof v === 'number' && (isOff(v) || v >= 0);
  if (!isValid(minHours) || !isValid(maxHours)) return 'Seed times must be -1 (none) or 0 hours or more';
  if (!isOff(minHours) && !isOff(maxHours) && minHours > maxHours) return 'Min seed time is higher than max';
  return null;
}

export function validateDeleteAfterDays(value: number): string | null {
  if (typeof value !== 'number' || (value !== -1 && !(value >= 0))) return 'Must be -1 (never) or 0 days or more';
  return null;
}

export function validatePeerCounts(minLeechers: number, minSeeders: number): string | null {
  if (minLeechers < 0 || !Number.isInteger(minLeechers)) return 'Min leechers must be 0 or more';
  if (minSeeders < 0 || !Number.isInteger(minSeeders)) return 'Min seeders must be 0 or more';
  return null;
}

export interface SettingsWarnings {
  port: string | null;
  speed: string | null;
  seed: string | null;
  rotation: string | null;
  ratio: string | null;
  seedTime: string | null;
  autoDelete: string | null;
  peer: string | null;
}

export function settingsWarnings(form: AppConfig): SettingsWarnings {
  return {
    port: validatePort(form.port),
    speed: validateUploadRates(form.minUploadRate, form.maxUploadRate),
    seed: validateSimultaneousSeed(form.simultaneousSeed),
    rotation: validateRotationInterval(form.seedRotationInterval, form.simultaneousSeed),
    ratio: validateRatioRange(form.minRatioTarget, form.maxRatioTarget),
    seedTime: validateSeedTimes(form.minSeedTime, form.maxSeedTime),
    autoDelete: validateDeleteAfterDays(form.deleteCompletedAfterDays),
    peer: validatePeerCounts(form.minLeechers, form.minSeeders),
  };
}

export function hasWarnings(warnings: SettingsWarnings): boolean {
  return Object.values(warnings).some(Boolean);
}
