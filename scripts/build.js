// Build src/<slug>.user.css → styles/<slug>.user.css (the files Stylus and USW install).
// Usage: npm run build            build everything
//        npm run build -- --bump  also patch-bump @version of styles whose output
//                                 changed since the last commit but kept the same version
import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'node:fs';
import { execFileSync } from 'node:child_process';
import { relative } from 'node:path';
import { ROOT, STYLES_DIR, listSources, listStyles, compile, parseUserCSS, bumpSource } from './lib.js';

/** Build every source. Returns { built: [{ src, code, changed }], errors: [msg] }. */
export function buildAll({ write = true } = {}) {
  mkdirSync(STYLES_DIR, { recursive: true });
  const built = [];
  const errors = [];
  for (const src of listSources()) {
    try {
      const code = compile(src);
      const old = existsSync(src.out) ? readFileSync(src.out, 'utf8') : null;
      const changed = code !== old;
      if (changed && write) writeFileSync(src.out, code);
      built.push({ src, code, changed });
    } catch (e) {
      errors.push(e.message);
    }
  }
  return { built, errors };
}

/** Output files in styles/ that no longer have a source. */
export function orphans() {
  const slugs = new Set(listSources().map((s) => s.slug));
  return listStyles().filter((s) => !slugs.has(s.slug));
}

/** The committed (HEAD) version of a built file, or null. */
function committed(path) {
  try {
    return execFileSync('git', ['show', `HEAD:${relative(ROOT, path)}`], { cwd: ROOT, encoding: 'utf8', stdio: ['ignore', 'pipe', 'ignore'] });
  } catch {
    return null;
  }
}

const strip = (code) => code.replace(/^\s*@version\s.*$/m, '');

/** Styles whose built output differs from HEAD while @version stayed the same. */
export function unbumped(built) {
  return built.filter(({ src, code }) => {
    const head = committed(src.out);
    if (head == null || strip(head) === strip(code)) return false;
    return parseUserCSS(head).meta.version === parseUserCSS(code).meta.version;
  });
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const bump = process.argv.includes('--bump');
  let { built, errors } = buildAll();
  for (const e of errors) console.error(`✗ ${e}`);

  let stale = unbumped(built);
  if (bump && stale.length) {
    for (const { src } of stale) console.log(`↑ ${src.slug} → ${bumpSource(src.path)}`);
    ({ built, errors } = buildAll());
    stale = [];
  }
  for (const { src, changed } of built) console.log(`${changed ? '✎' : '·'} styles/${src.file}`);
  for (const { src } of stale) {
    console.warn(`! ${src.slug}: output changed since last commit but @version is the same. Installed copies won't update. Run \`npm run build -- --bump\`.`);
  }
  for (const o of orphans()) console.warn(`! styles/${o.file} has no src/${o.file}. Delete it, or move it to src/.`);
  if (errors.length) process.exit(1);
}
