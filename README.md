# userstyles

My userstyles for the [Stylus](https://github.com/openstyles/stylus) browser extension. They live in git, I test them with live reload, and I publish them to [userstyles.world](https://userstyles.world).

There are no dependencies, only Node 20 or newer. A small build step lets styles share code.

```
src/<slug>.user.css      one source file per style: edit these
src/_shared/*.css        shared partials, pulled in with @import
styles/<slug>.user.css   built output: what Stylus and USW install (committed, don't edit)
scripts/                 build, dev server, scaffolding, validation, publishing
```

## Workflow

### 0. Clone or fork this repo
```sh
git clone https://github.com/imdevan/stylus.git
cd stylus
```
No `npm install` needed, there are no dependencies. Turn on the git hook once per clone:
```sh
npm run setup   # git config core.hooksPath .githooks
```
The pre-commit hook builds, patch-bumps `@version` of every style whose output changed since the last commit,
and stages the result, so a commit always ships a version installed copies will pick up. It stops if `src/`
has unstaged changes (stage or stash them). Skip it once with `git commit --no-verify`.

### 1. Create a style
```sh
npm run new my-style github.com          # plain CSS
npm run new my-style github.com stylus   # use the Stylus preprocessor (@preprocessor stylus)
```
This creates `src/my-style.user.css`. Its header only needs `@name`, `@version` and `@description`.
The build fills in whatever metadata the source leaves out: `@namespace`, `@author`, `@license`, `@homepageURL`, `@updateURL` and `@preprocessor`.

### Sharing code between styles
Put shared code in `src/_shared/` and import it with a relative path, usually inside an `@-moz-document` block:
```css
@-moz-document domain("github.com") {
  @import "./_shared/dark-base.css";
  /* style-specific rules */
}
```
`npm run build` replaces each local `@import "…";` line with the file's contents, indented to match.
Partials can import other partials. Remote imports (`@import url(https://…)`) are left as they are.
A missing file or an import cycle stops the build with an error.

### Sharing user options (`@var`)
A partial can declare the `@var` options it uses in a `==UserVars==` block. When a style imports the partial,
the build moves those declarations into the style's `==UserStyle==` header:
```css
/* src/_shared/player.css */
/* ==UserVars==
@var checkbox hideHeader "Hide header" 1
@var checkbox hideCursor "Hide cursor" 0
==/UserVars== */
if hideHeader
  header
    display none
```
- A partial can hold only a `==UserVars==` block. Importing it adds the options and no CSS.
- If two partials declare the same var identically, it's added once. If the declarations differ, the build stops with an error.
- A `@var` in the style's own header wins over a partial's declaration with the same name. Use this to change a default for one style.
- `checkbox`/`select` vars can only switch rules on and off with `@preprocessor stylus` or `less`. With `default`, a var is only a CSS custom property (`var(--hideHeader)`).
  Make sure the style uses the preprocessor that its partials are written for.

```sh
npm run build              # src/ → styles/
npm run build -- --bump    # also patch-bump @version for styles whose output changed
```
Installed copies only update when `@version` goes up. Editing a partial changes every style that imports it,
so `build` warns about any style whose output changed since the last commit while its version stayed the same.
`--bump` bumps those for you.

### 2. Test it in the browser with hot reload
```sh
npm run dev        # http://localhost:5173
```
1. Open http://localhost:5173 and click a style. Stylus opens its install page.
2. Tick **Live reload**, then click **Install**.
3. Keep that install tab open. Each time you save a source or a partial, the style updates on every open page.

The dev server builds each style when Stylus requests it, and it rebuilds `styles/` whenever `src/` changes.

If the installer doesn't offer Live reload for the localhost URL, open the file itself
(`file:///…/styles/my-style.user.css`). That's the built file, so keep `npm run dev` running to rebuild it. For that to work, go to `chrome://extensions` → Stylus → Details
and turn on **Allow access to file URLs**.

### 3. Validate
```sh
npm run check
```
This builds in memory and fails if `styles/` doesn't match `src/` (run `npm run build` and commit).
Then it checks the built output for the same things userstyles.world does: `@name`, `@namespace` and `@version` (semver),
at least one `@-moz-document` section, and the USW length limits. CI runs it on every push.

### 4. Publish: push to GitHub, and userstyles.world mirrors it
Do this once per style:
1. `npm run urls` prints each style's raw GitHub URL.
2. On userstyles.world, choose **Import**, paste the URL, and tick **mirror updates from the original source** (code and meta).

After that, publishing is just:
```sh
git add -A && git commit -m "my-style: …" && git push   # the hook builds and bumps
```
Without the hook, run `npm run build -- --bump` before committing. It only bumps styles whose output differs from
the last commit, so a change that was committed without a bump won't be picked up later.
USW picks up the new version on its next mirror sync. Installed copies also update through `@updateURL`.

## Moving existing styles over
For each style on your USW account, download its code (`https://userstyles.world/api/style/<id>.user.css`)
into `src/<slug>.user.css`, then run `npm run build` and `npm run check`. Keep the slug the same as the old file name so the raw URL stays the same.
You can delete metadata lines that the build fills in, and move repeated code into `src/_shared/`.
On USW, edit the style so it mirrors from the new GitHub URL.
