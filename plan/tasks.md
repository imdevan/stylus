# Tasks

Plan for the userstyles repo described in `simple.md`.

## Decisions

- **Source format:** each style is one UserCSS file, `styles/<slug>.user.css`, with a `==UserStyle==` metadata block. The Stylus extension and userstyles.world (USW) both read this format directly. Plain CSS, `@preprocessor stylus` and `@preprocessor less` all work, so there is no build step.
- **Tooling:** Node with no dependencies (Node 26 is installed). Scripts go in `scripts/` and run through `npm run`.
- **Hot reload:** a local dev server serves `styles/` over `http://localhost`. You install a style from it in Stylus once, with the installer's **Live reload** box ticked. After that, every save to the file updates the style in the browser.
- **Version control and publishing:** the repo goes on GitHub. USW imports each style from its raw GitHub URL, with "mirror updates from original source" turned on. After that, a `git push` is the deploy: USW picks up changes on its own sync. No credentials are needed.
- **Direct USW push (optional, experimental):** USW has an OAuth/JWT API (`POST /api/style/:id`, scope `style`). It has no personal-token UI and no public docs, so a push script is provided but the GitHub mirror is the main path.

## Tasks

1. [x] Scaffold: `package.json`, `.gitignore`, `README.md`, `styles/`, `scripts/`.
2. [x] `scripts/lib.js`: parse UserCSS metadata, list styles.
3. [x] `npm run new <slug>`: create a new style from a template (`@name`, `@namespace`, `@version`, `@-moz-document`, plus `@updateURL` pointing to the GitHub raw file).
4. [x] `npm run check`: validate every style the way USW does. It needs name, namespace and version metadata, a semver version, and at least one `@-moz-document` block, and it checks that braces balance for plain CSS.
5. [x] `npm run dev`: dev server with an index page that has an install link for each style. It serves files with no-cache headers so live reload always gets fresh code.
6. [x] `npm run urls`: print the raw GitHub URL of each style, to paste into USW's "Import" page.
7. [x] `npm run usw:push`: experimental. Push code to USW through the API, using `USW_TOKEN` and the style→ID map in `usw.json`.
8. [x] GitHub Action: run `npm run check` on push and on PRs.
9. [x] Example style to prove the full loop.
10. [x] `git init` and first commit (local).
11. [ ] **Needs user:** create the GitHub repo (`gh repo create`) and push.
12. [ ] **Needs user:** import each style into USW from its raw URL, with mirroring turned on. Optionally migrate existing USW styles into `styles/`.
