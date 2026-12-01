import { mkdtempSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

process.env['DATA_DIR'] ??= mkdtempSync(join(tmpdir(), 'seedr-test-data-'));
