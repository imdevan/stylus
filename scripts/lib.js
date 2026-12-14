import { readFileSync, readdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

export const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..');
export const STYLES_DIR = join(ROOT, 'styles');
export const pkg = JSON.parse(readFileSync(join(ROOT, 'package.json'), 'utf8'));

/** Raw GitHub base URL for files in styles/. */
export const rawBase = () =>
  `https://raw.githubusercontent.com/${pkg.config.github}/${pkg.config.branch}/styles`;

/** List styles as { slug, file, path }. */
export function listStyles() {
  return readdirSync(STYLES_DIR)
    .filter((f) => f.endsWith('.user.css'))
    .sort()
    .map((file) => ({ slug: file.replace(/\.user\.css$/, ''), file, path: join(STYLES_DIR, file) }));
}

/** Parse the ==UserStyle== block. Returns { meta, body, error }. */
export function parseUserCSS(code) {
  const m = code.match(/\/\*\s*==UserStyle==([\s\S]*?)==\/UserStyle==\s*\*\//);
  if (!m) return { meta: {}, body: code, error: 'missing /* ==UserStyle== ... ==/UserStyle== */ block' };
  const meta = {};
  for (const line of m[1].split('\n')) {
    const kv = line.match(/^\s*@([\w-]+)\s+(.*?)\s*$/);
    if (!kv) continue;
    const [, key, value] = kv;
    if (key === 'var' || key === 'advanced') (meta.vars ??= []).push(value);
    else meta[key] = value;
  }
  return { meta, body: code.slice(m.index + m[0].length) };
}
