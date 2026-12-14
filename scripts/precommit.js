// Git pre-commit hook (.githooks/pre-commit): build, patch-bump every style whose
// output changed since the last commit, and stage the result.
// Skip it once with `git commit --no-verify`.
import { execFileSync } from 'node:child_process';
import { relative } from 'node:path';
import { ROOT, bumpSource } from './lib.js';
import { buildAll, unbumped } from './build.js';

const git = (...args) => execFileSync('git', args, { cwd: ROOT, encoding: 'utf8' }).trim();
const lines = (s) => (s ? s.split('\n') : []);

// The build reads the working tree, so src/ must match what is staged.
const unstaged = lines(git('diff', '--name-only', '--', 'src'));
if (unstaged.length) {
  console.error(`pre-commit: src/ has unstaged changes. Stage or stash them first:\n  ${unstaged.join('\n  ')}`);
  process.exit(1);
}

let { built, errors } = buildAll();
const stale = unbumped(built);
for (const { src } of stale) console.log(`pre-commit: ↑ ${src.slug} → ${bumpSource(src.path)}`);
if (stale.length) ({ built, errors } = buildAll());
if (errors.length) {
  for (const e of errors) console.error(`✗ ${e}`);
  process.exit(1);
}

// Stage the bumped sources and the output of every source that is in the index
// (an untracked new style stays out until you add it yourself).
const tracked = new Set(lines(git('ls-files', '--', 'src')));
const paths = built
  .filter(({ src }) => tracked.has(relative(ROOT, src.path)))
  .flatMap(({ src }) => [src.path, src.out]);
if (paths.length) git('add', '--', ...paths);
