import { existsSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { SRC_DIR } from './lib.js';

const [slug, domain = 'example.com', preprocessor = 'default'] = process.argv.slice(2);
if (!slug || !/^[a-z0-9][a-z0-9-]*$/.test(slug)) {
  console.error('usage: npm run new <slug> [domain] [default|stylus|less]');
  process.exit(1);
}
const path = join(SRC_DIR, `${slug}.user.css`);
if (existsSync(path)) {
  console.error(`exists: ${path}`);
  process.exit(1);
}
const name = slug.replace(/-/g, ' ').replace(/\b\w/g, (c) => c.toUpperCase());

writeFileSync(path, `/* ==UserStyle==
@name           ${name}
@version        1.0.0
@description    ${name} for ${domain}
@preprocessor   ${preprocessor}
==/UserStyle== */

/* Shared code: @import "./_shared/<file>.css"; (inlined by npm run build) */

@-moz-document domain("${domain}") {
  body {
    /* your styles */
  }
}
`);
console.log(`created ${path}\nnpm run build (or npm run dev) writes styles/${slug}.user.css`);
