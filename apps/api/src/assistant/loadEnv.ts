import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

function parseEnvContent(content: string): Array<[string, string]> {
  const entries: Array<[string, string]> = [];
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const normalized = line.startsWith('export ') ? line.slice(7).trim() : line;
    const eqIndex = normalized.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = normalized.slice(0, eqIndex).trim();
    if (!key) continue;
    let value = normalized.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    entries.push([key, value]);
  }
  return entries;
}

/**
 * Loads local `.env` files (apps/api/.env first, then workspace root .env)
 * without overwriting environment variables already set by the caller/CLI.
 */
export function loadLocalEnvFiles(): void {
  const here = path.dirname(fileURLToPath(import.meta.url));
  const apiRoot = path.resolve(here, '..', '..');
  const repoRoot = path.resolve(apiRoot, '..', '..');
  const candidates = [path.join(apiRoot, '.env'), path.join(repoRoot, '.env')];

  for (const filePath of candidates) {
    if (!fs.existsSync(filePath)) continue;
    try {
      const content = fs.readFileSync(filePath, 'utf8');
      for (const [key, value] of parseEnvContent(content)) {
        const current = process.env[key];
        if (current === undefined || current === '') {
          process.env[key] = value;
        }
      }
    } catch {
      // Ignore unreadable local env files
    }
  }
}
