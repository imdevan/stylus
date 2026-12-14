// EXPERIMENTAL: push style code straight to userstyles.world through its API.
// The default publishing path is the GitHub mirror (see README). This script
// exists for instant updates without waiting for USW's mirror sync.
//
// Needs: USW_TOKEN, an OAuth access token with the "style" scope, and usw.json
// mapping slugs to USW style IDs, e.g. { "example-dark": 12345 }.
// Usage: npm run usw:push [slug ...]   (no args = every style in usw.json)
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import { ROOT, STYLES_DIR, parseUserCSS } from './lib.js';

const API = process.env.USW_API ?? 'https://userstyles.world/api';
const token = process.env.USW_TOKEN;
const mapPath = join(ROOT, 'usw.json');
if (!token) throw new Error('set USW_TOKEN (OAuth access token with "style" scope)');
if (!existsSync(mapPath)) throw new Error('create usw.json: { "<slug>": <usw style id> }');

const map = JSON.parse(readFileSync(mapPath, 'utf8'));
const slugs = process.argv.slice(2).length ? process.argv.slice(2) : Object.keys(map);
let failed = 0;

for (const slug of slugs) {
  const id = map[slug];
  if (!id) { console.error(`✗ ${slug}: no id in usw.json`); failed++; continue; }
  const headers = { authorization: `Bearer ${token}`, 'content-type': 'application/json' };
  const current = await fetch(`${API}/style/${id}`).then((r) => r.json());
  if (!current.data) { console.error(`✗ ${slug}: cannot read style ${id}`); failed++; continue; }
  const code = readFileSync(join(STYLES_DIR, `${slug}.user.css`), 'utf8');
  const { meta } = parseUserCSS(code);
  // Send the current fields back too: USW recomputes the slug from name on every save.
  const body = { ...current.data, code, name: meta.name ?? current.data.name, description: meta.description ?? current.data.description };
  const res = await fetch(`${API}/style/${id}`, { method: 'POST', headers, body: JSON.stringify(body) });
  const text = await res.text();
  if (res.ok) console.log(`✓ ${slug} → ${id}: ${text}`);
  else { console.error(`✗ ${slug} → ${id}: HTTP ${res.status} ${text}`); failed++; }
}
if (failed) process.exit(1);
