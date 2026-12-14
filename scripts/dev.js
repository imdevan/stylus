import { createServer } from 'node:http';
import { readFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { STYLES_DIR, listStyles, parseUserCSS, pkg } from './lib.js';

const port = Number(process.env.PORT ?? pkg.config.port);
const esc = (s = '') => s.replace(/[&<>"]/g, (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`);

function index() {
  const rows = listStyles().map(({ file, path }) => {
    const { meta } = parseUserCSS(readFileSync(path, 'utf8'));
    return `<li><a href="/styles/${file}">${esc(meta.name ?? file)}</a> <small>v${esc(meta.version)} · ${esc(file)}</small><br><small>${esc(meta.description)}</small></li>`;
  });
  return `<!doctype html><meta charset="utf-8"><title>userstyles dev</title>
<style>body{font:15px/1.5 system-ui;max-width:42rem;margin:3rem auto;padding:0 1rem}li{margin:.75rem 0}small{color:#777}</style>
<h1>userstyles dev server</h1>
<p>Click a style. Stylus opens its installer: tick <b>Live reload</b>, then install.
Keep that installer tab open; every save in your editor updates the style.</p>
<ul>${rows.join('')}</ul>`;
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const headers = { 'cache-control': 'no-store', 'access-control-allow-origin': '*' };
  if (url.pathname === '/') {
    res.writeHead(200, { ...headers, 'content-type': 'text/html; charset=utf-8' });
    return res.end(index());
  }
  const m = url.pathname.match(/^\/styles\/([\w.-]+\.user\.css)$/);
  const path = m && join(STYLES_DIR, basename(m[1]));
  if (!path || !existsSync(path)) {
    res.writeHead(404, headers);
    return res.end('not found');
  }
  res.writeHead(200, { ...headers, 'content-type': 'text/css; charset=utf-8' });
  res.end(readFileSync(path));
}).listen(port, '127.0.0.1', () => console.log(`userstyles dev server: http://localhost:${port}`));
