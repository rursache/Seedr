import { basename, extname } from 'node:path';

const MAX_COPIES = 1000;

export function uniqueTorrentFilename(filename: string, isTaken: (candidate: string) => boolean): string {
  if (!isTaken(filename)) return filename;

  const extension = extname(filename);
  const stem = basename(filename, extension);
  for (let copy = 2; copy <= MAX_COPIES; copy++) {
    const candidate = `${stem} (${copy})${extension}`;
    if (!isTaken(candidate)) return candidate;
  }
  throw new Error(`No free filename left for ${filename}`);
}
