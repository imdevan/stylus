# userstyles

My userstyles for the [Stylus](https://github.com/openstyles/stylus) browser extension. They live in git, I test them with live reload, and I publish them to [userstyles.world](https://userstyles.world).

There's no build step and no dependencies, only Node 20 or newer.

```
styles/<slug>.user.css   one UserCSS file per style (the source of truth)
scripts/                 dev server, scaffolding, validation, publishing
```

## Workflow

### 1. Create a style
```sh
npm run new my-style github.com          # plain CSS
npm run new my-style github.com stylus   # use the Stylus preprocessor (@preprocessor stylus)
```

### 2. Test it in the browser with hot reload
```sh
npm run dev        # http://localhost:5173
```
1. Open http://localhost:5173 and click a style. Stylus opens its install page.
2. Tick **Live reload**, then click **Install**.
3. Keep that install tab open. Each time you save the file in your editor, the style updates on every open page.

If the installer doesn't offer Live reload for the localhost URL, open the file itself
(`file:///…/styles/my-style.user.css`). For that to work, go to `chrome://extensions` → Stylus → Details
and turn on **Allow access to file URLs**.

### 3. Validate
```sh
npm run check
```
This checks the same things userstyles.world does: `@name`, `@namespace` and `@version` (semver),
at least one `@-moz-document` section, and the USW length limits. CI runs it on every push.

### 4. Publish: push to GitHub, and userstyles.world mirrors it
Do this once per style:
1. `npm run urls` prints each style's raw GitHub URL.
2. On userstyles.world, choose **Import**, paste the URL, and tick **mirror updates from the original source** (code and meta).

After that, publishing is just:
```sh
# bump @version in the style, then
git commit -am "my-style: …" && git push
```
USW picks up the new version on its next mirror sync. Installed copies also update through `@updateURL`.

### Optional: push to USW right away (experimental)
`npm run usw:push [slug…]` sends the code straight to the USW API (`POST /api/style/:id`).
You need:
- `USW_TOKEN`: an OAuth access token with the `style` scope. USW issues these through its OAuth flow and has no personal-token page.
- `usw.json`: a map from slug to USW style ID, e.g. `{ "my-style": 12345 }`.

## Moving existing styles over
For each style on your USW account, download its code (`https://userstyles.world/api/style/<id>.user.css`)
into `styles/<slug>.user.css`, add the `@updateURL` line (see `npm run new` output), and run `npm run check`.
On USW, edit the style so it mirrors from the new GitHub URL.
