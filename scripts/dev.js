import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { readFileSync, existsSync } from 'node:fs';
import { join, basename } from 'node:path';
import { STYLES_DIR, listStyles, parseUserCSS, pkg } from './lib.js';

const port = Number(process.env.PORT ?? pkg.config.port);
const esc = (s = '') => s.replace(/[&<>"]/g, (c) => `&${{ '&': 'amp', '<': 'lt', '>': 'gt', '"': 'quot' }[c]};`);

/** Targets from @-moz-document rules: [{ label, href }] (href null for regexp). */
function targets(body) {
  const seen = new Map();
  for (const doc of body.matchAll(/@-moz-document\s+([^{]+)\{/g)) {
    for (const [, fn, , value] of doc[1].matchAll(/(domain|url-prefix|url|regexp)\(\s*(["']?)(.*?)\2\s*\)/g)) {
      const href = fn === 'domain' ? `https://${value}/` : fn === 'regexp' ? null : value;
      const label = fn === 'regexp' ? `regexp(${value})` : value;
      if (!seen.has(label)) seen.set(label, { label, href });
    }
  }
  return [...seen.values()];
}

const link = (href, text) => `<a href="${esc(href)}" target="_blank" rel="noopener">${esc(text)}</a>`;

function index() {
  const rows = listStyles().map(({ file, path }) => {
    const { meta, body } = parseUserCSS(readFileSync(path, 'utf8'));
    const domains = targets(body).map((t) => (t.href ? link(t.href, t.label) : `<code>${esc(t.label)}</code>`));
    return `<li>${link(`/styles/${file}`, meta.name ?? file)} <small>v${esc(meta.version)} · ${esc(file)}</small><br><small>${esc(meta.description)}</small>${
      domains.length ? `<br><small>domains: ${domains.join(', ')}</small>` : ''
    }</li>`;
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
}).listen(port, '127.0.0.1', () => {
  const url = `http://localhost:${port}`;
  console.log(`userstyles dev server: ${url}`);
  if (process.env.NO_OPEN) return;
  const [cmd, args] =
    process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => {}).unref();
});
