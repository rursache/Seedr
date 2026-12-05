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

export function validateRatioTarget(min: number, max: number): string | null {
  if (min !== -1 && !(min > 0)) return 'Ratio target must be -1 (unlimited) or a positive number';
  if (max === -1) return null;
  if (!(max > 0)) return 'Max ratio target must be -1 (same as min) or a positive number';
  if (min === -1) return 'Set a min ratio target before a max ratio target';
  if (max < min) return 'Max ratio target is lower than the min ratio target';
  return null;
}

export function validateDeleteAfterDays(value: number): string | null {
  if (value !== -1 && !(value >= 0)) return 'Must be -1 (never) or 0 or more days';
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
  deletion: string | null;
  peer: string | null;
}

export function settingsWarnings(form: AppConfig): SettingsWarnings {
  return {
    port: validatePort(form.port),
    speed: validateUploadRates(form.minUploadRate, form.maxUploadRate),
    seed: validateSimultaneousSeed(form.simultaneousSeed),
    rotation: validateRotationInterval(form.seedRotationInterval, form.simultaneousSeed),
    ratio: validateRatioTarget(form.uploadRatioTarget, form.maxRatioTarget),
    deletion: validateDeleteAfterDays(form.deleteCompletedAfterDays),
    peer: validatePeerCounts(form.minLeechers, form.minSeeders),
  };
}

export function hasWarnings(warnings: SettingsWarnings): boolean {
  return Object.values(warnings).some(Boolean);
}
