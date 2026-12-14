import { parseUserCSS, parseVarDecls } from './lib.js';
import { buildAll, orphans } from './build.js';

// Mirrors what userstyles.world requires (ValidateCode): name, namespace,
// version, and at least one @-moz-document section.
const SEMVER = /^\d+\.\d+\.\d+([-+][\w.-]+)?$/;
// Builds in memory and checks the result, so styles/ must match src/.
const { built, errors } = buildAll({ write: false });
let failed = errors.length;
for (const e of errors) console.error(`✗ ${e}`);
for (const o of orphans()) {
  failed++;
  console.error(`✗ styles/${o.file} has no src/${o.file}`);
}

for (const { src: { file }, code, changed } of built) {
  const { meta, body, error } = parseUserCSS(code);
  const errs = error ? [error] : [];
  if (changed) errs.push('styles/ is out of date with src/: run `npm run build` and commit');
  for (const k of ['name', 'namespace', 'version']) if (!meta[k]) errs.push(`missing @${k}`);
  if (meta.version && !SEMVER.test(meta.version)) errs.push(`@version "${meta.version}" is not semver`);
  if (meta.name && meta.name.length > 50) errs.push('@name longer than 50 chars (USW limit)');
  if (meta.description && meta.description.length > 160) errs.push('@description longer than 160 chars (USW limit)');
  if (!/@-moz-document\s/.test(body)) errs.push('no @-moz-document section (USW requires one)');
  const header = code.match(/==UserStyle==([\s\S]*?)==\/UserStyle==/)?.[1] ?? '';
  const names = parseVarDecls(header).map((d) => d.name);
  const dupes = [...new Set(names.filter((n, i) => names.indexOf(n) !== i))];
  if (dupes.length) errs.push(`@var declared more than once: ${dupes.join(', ')}`);
  const pre = meta.preprocessor ?? 'default';
  if (!['default', 'uso', 'stylus', 'less'].includes(pre)) errs.push(`unknown @preprocessor "${pre}"`);
  if (pre === 'default') {
    const stripped = body.replace(/\/\*[\s\S]*?\*\//g, '').replace(/"(?:\\.|[^"\\])*"|'(?:\\.|[^'\\])*'/g, '');
    const open = (stripped.match(/{/g) ?? []).length;
    const close = (stripped.match(/}/g) ?? []).length;
    if (open !== close) errs.push(`unbalanced braces ({=${open}, }=${close})`);
  }
  if (errs.length) {
    failed++;
    console.error(`✗ ${file}\n${errs.map((e) => `    - ${e}`).join('\n')}`);
  } else {
    console.log(`✓ ${file}  (${meta.name} v${meta.version})`);
  }
}
if (failed) process.exit(1);
