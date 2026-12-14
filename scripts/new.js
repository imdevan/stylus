import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { STYLES_DIR, pkg, rawBase } from './lib.js';

const [slug, domain = 'example.com', preprocessor = 'default'] = process.argv.slice(2);
if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
  console.error('usage: npm run new <slug> [domain] [default|stylus|less]');
  process.exit(1);
}
const path = join(STYLES_DIR, `${slug}.user.css`);
if (existsSync(path)) {
  console.error(`exists: ${path}`);
  process.exit(1);
}
const name = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());
const [owner] = pkg.config.github.split('/');

writeFileSync(path, `/* ==UserStyle==
@name           ${name}
@namespace      github.com/${pkg.config.github}
@version        1.0.0
@description    ${name} for ${domain}
@author         ${owner}
@license        MIT
@homepageURL    https://github.com/${pkg.config.github}
@updateURL      ${rawBase()}/${slug}.user.css
@preprocessor   ${preprocessor}
==/UserStyle== */

@-moz-document domain("${domain}") {
  body {
    /* your styles */
  }
}
`);
console.log(`created ${path}`);
