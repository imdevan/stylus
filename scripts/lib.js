import { readFileSync, readdirSync, existsSync, writeFileSync } from 'node:fs';
import { join, dirname, resolve, relative } from 'node:path';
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

// ---- build: src/<slug>.user.css → styles/<slug>.user.css ------------------

export const SRC_DIR = join(ROOT, 'src');

/** List source styles: top-level src/*.user.css (partials live in subfolders like src/_shared/). */
export function listSources() {
  return readdirSync(SRC_DIR)
    .filter((f) => f.endsWith('.user.css'))
    .sort()
    .map((file) => ({
      slug: file.replace(/\.user\.css$/, ''),
      file,
      path: join(SRC_DIR, file),
      out: join(STYLES_DIR, file),
    }));
}

const IMPORT = /^([ \t]*)@import\s+(?:url\(\s*)?(["'])([^"']+)\2\s*\)?\s*;[ \t]*$/gm;
const REMOTE = /^(?:[a-z][a-z0-9+.-]*:|\/\/)/i;
const USERVARS = /\/\*\s*==UserVars==([\s\S]*?)==\/UserVars==\s*\*\/[ \t]*\n?/;

/**
 * Split a metadata block into @var/@advanced declarations: [{ name, text }].
 * A declaration runs until the next line that starts with `@`, so multi-line
 * `select`/`dropdown` options in `{ … }` stay together.
 */
export function parseVarDecls(block) {
  const decls = [];
  let cur = null;
  for (const line of block.split('\n')) {
    if (/^\s*@/.test(line)) {
      cur = null;
      const m = line.match(/^\s*@(?:var|advanced)\s+\S+\s+([\w-]+)/);
      if (m) decls.push((cur = { name: m[1], lines: [line.trim()] }));
    } else if (cur && line.trim()) {
      cur.lines.push(line.replace(/\s+$/, ''));
    }
  }
  return decls.map(({ name, lines }) => ({ name, text: lines.join('\n') }));
}

const norm = (t) => t.replace(/\s+/g, ' ').trim();

/**
 * Under a tab-indented import, turn the partial's leading spaces into tabs (one per indent level).
 * Stylus can't parse some tab-then-spaces mixes, e.g. `\t* {` followed by `\t  prop: value`.
 */
function reindent(text, indent) {
  if (!indent.includes('\t')) return text;
  const widths = text.split('\n').map((l) => l.match(/^ */)[0].length).filter(Boolean);
  if (!widths.length) return text;
  const unit = Math.min(...widths);
  return text.replace(/^ +/gm, (sp) => '\t'.repeat(Math.floor(sp.length / unit)) + ' '.repeat(sp.length % unit));
}

/**
 * Inline local `@import "path";` lines (relative to the importing file), recursively.
 * A partial's `/* ==UserVars== … ==/UserVars== *\/` block is removed from the body and its
 * declarations are added to `vars` (a Map name → { text, from }).
 */
function inline(code, file, stack, vars) {
  return code.replace(IMPORT, (line, indent, _q, target) => {
    if (REMOTE.test(target)) return line; // url imports stay as they are
    const path = resolve(dirname(file), target);
    const rel = relative(ROOT, path);
    if (!existsSync(path)) throw new Error(`${relative(ROOT, file)}: @import "${target}" not found (${rel})`);
    if (stack.includes(path)) throw new Error(`import cycle: ${[...stack, path].map((p) => relative(ROOT, p)).join(' → ')}`);
    let text = readFileSync(path, 'utf8');
    if (/==UserStyle==/.test(text)) throw new Error(`${rel}: partials must not have a ==UserStyle== block`);
    const vm = text.match(USERVARS);
    if (vm) {
      text = text.slice(0, vm.index) + text.slice(vm.index + vm[0].length);
      for (const d of parseVarDecls(vm[1])) {
        const prev = vars.get(d.name);
        if (!prev) vars.set(d.name, { text: d.text, from: rel });
        else if (norm(prev.text) !== norm(d.text)) {
          throw new Error(`@var ${d.name} is declared differently in ${prev.from} and ${rel}`);
        }
      }
    }
    const body = reindent(inline(text, path, [...stack, path], vars).replace(/^\s+|\s+$/g, ''), indent);
    return body.split('\n').map((l) => (l ? indent + l : l)).join('\n');
  });
}

/** Metadata every style gets unless its source sets it. */
export function defaultMeta(slug) {
  const [owner] = pkg.config.github.split('/');
  return {
    namespace: `github.com/${pkg.config.github}`,
    author: owner,
    license: 'MIT',
    homepageURL: `https://github.com/${pkg.config.github}`,
    updateURL: `${rawBase()}/${slug}.user.css`,
    preprocessor: 'default',
  };
}

/** Build one source into the installable UserCSS text. Throws on errors. */
export function compile({ slug, file, path }) {
  const code = readFileSync(path, 'utf8');
  const m = code.match(/\/\*\s*==UserStyle==([\s\S]*?)==\/UserStyle==\s*\*\//);
  if (!m) throw new Error(`src/${file}: missing /* ==UserStyle== ... ==/UserStyle== */ block`);
  const { meta } = parseUserCSS(code);
  const vars = new Map();
  const body = inline(code.slice(m.index + m[0].length), path, [path], vars);
  // Vars from partials go into the header, unless the style declares the same name itself (it wins).
  const own = new Set(parseVarDecls(m[1]).map((d) => d.name));
  const hoisted = [...vars].filter(([name]) => !own.has(name)).map(([, v]) => `${v.text}\n`);
  const missing = Object.entries(defaultMeta(slug)).filter(([k]) => !(k in meta));
  const pad = (k) => `@${k}`.padEnd(16);
  const header = m[0].replace(
    /==\/UserStyle==/,
    `${missing.map(([k, v]) => `${pad(k)}${v}\n`).join('')}${hoisted.join('')}==/UserStyle==`,
  );
  return `${code.slice(0, m.index)}${header}\n/* Generated from src/${file} by \`npm run build\`. Edit the source, not this file. */\n${body.replace(/^\n+/, '\n')}`;
}

/** Bump the patch version in a source file's metadata. Returns the new version. */
export function bumpSource(path) {
  const code = readFileSync(path, 'utf8');
  let next;
  const out = code.replace(/^(\s*@version\s+)(\d+)\.(\d+)\.(\d+)(\S*)/m, (_, pre, a, b, c) => {
    next = `${a}.${b}.${Number(c) + 1}`;
    return pre + next;
  });
  if (!next) throw new Error(`${relative(ROOT, path)}: no semver @version to bump`);
  writeFileSync(path, out);
  return next;
}
