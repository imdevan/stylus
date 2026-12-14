import { createServer } from 'node:http';
import { spawn } from 'node:child_process';
import { watch } from 'node:fs';
import { SRC_DIR, listSources, compile, parseUserCSS, pkg } from './lib.js';
import { buildAll } from './build.js';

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
  const rows = listSources().map((src) => {
    const { file } = src;
    let code;
    try { code = compile(src); } catch (e) { return `<li><b>${esc(file)}</b><br><small class="err">${esc(e.message)}</small></li>`; }
    const { meta, body } = parseUserCSS(code);
    const domains = targets(body).map((t) => (t.href ? link(t.href, t.label) : `<code>${esc(t.label)}</code>`));
    return `<li>${link(`/styles/${file}`, meta.name ?? file)} <small>v${esc(meta.version)} · ${esc(file)}</small><br><small>${esc(meta.description)}</small>${domains.length ? `<br><small class="domains">domains: ${domains.join(', ')}</small>` : ''
      }</li>`;
  });
  return `<!doctype html><meta charset="utf-8"><title>userstyles dev</title>
<style>
body{font:15px/1.5 system-ui;max-width:42rem;margin:3rem auto;padding:0 1rem}
small{color:#777}
.err{color:#d33}
ul{list-style:none;padding:0}
li{position:relative;margin:.75rem 0;padding:.75rem 1rem;border:1px solid #ccc;border-radius:.5rem;background:#fafafa;cursor:pointer;transition:background .15s,border-color .15s,box-shadow .15s,transform .05s}
li:hover{border-color:#28fefe;box-shadow:0 4px 16px rgb(40 89 89 / .618)}
li:hover > a{color:#285959}
li:active{transform:translateY(1px)}
li:has(> a:focus-visible){outline:2px solid #28fefe;outline-offset:2px}
li > a{font-weight:600;color:inherit;text-decoration:none}
li > a::after{content:"";position:absolute;inset:0;border-radius:inherit}
li > a:focus-visible{outline:none}
.domains a{position:relative;z-index:1;color:#285959}
#q{width:100%;box-sizing:border-box;font:inherit;padding:.5rem .75rem;border:1px solid #ccc;border-radius:.5rem;background:#fff;color:inherit}
#q:focus{outline:2px solid #28fefe;outline-offset:1px;border-color:transparent}
@media (prefers-color-scheme:dark){body{background:#151515;color:#ddd}li{background:#1e1e1e;border-color:#333}li:hover > a,.domains a{color:#28fefe}#q{background:#1e1e1e;border-color:#333}}
</style>
<h1>userstyles dev server</h1>
<p>Click a style. Stylus opens its installer: tick <b>Live reload</b>, then install.
Keep that installer tab open; every save in your editor updates the style.</p>
<input id="q" type="search" placeholder="Search styles… (Enter opens top result)" autocomplete="off" autofocus>
<ul>${rows.join('')}</ul>
<script>
const q = document.getElementById('q');
const items = [...document.querySelectorAll('ul > li')];
const text = new Map(items.map((li) => [li, li.textContent.toLowerCase()]));
q.addEventListener('input', () => {
  const terms = q.value.toLowerCase().split(/\\s+/).filter(Boolean);
  for (const li of items) li.hidden = !terms.every((t) => text.get(li).includes(t));
});
q.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter' || !q.value.trim()) return;
  items.find((li) => !li.hidden)?.querySelector('a')?.click();
});
q.focus();
</script>`;
}

createServer((req, res) => {
  const url = new URL(req.url, 'http://x');
  const headers = { 'cache-control': 'no-store', 'access-control-allow-origin': '*' };
  if (url.pathname === '/') {
    res.writeHead(200, { ...headers, 'content-type': 'text/html; charset=utf-8' });
    return res.end(index());
  }
  const m = url.pathname.match(/^\/styles\/([\w.-]+\.user\.css)$/);
  const src = m && listSources().find((s) => s.file === m[1]);
  if (!src) {
    res.writeHead(404, headers);
    return res.end('not found');
  }
  // Build fresh on every request, so Stylus live reload sees changes to partials too.
  let code;
  try {
    code = compile(src);
  } catch (e) {
    res.writeHead(500, { ...headers, 'content-type': 'text/plain; charset=utf-8' });
    return res.end(e.message);
  }
  res.writeHead(200, { ...headers, 'content-type': 'text/css; charset=utf-8' });
  res.end(code);
}).listen(port, '127.0.0.1', () => {
  const url = `http://localhost:${port}`;
  console.log(`userstyles dev server: ${url}`);
  rebuild();
  if (process.env.NO_OPEN) return;
  const [cmd, args] =
    process.platform === 'darwin' ? ['open', [url]] : process.platform === 'win32' ? ['cmd', ['/c', 'start', '', url]] : ['xdg-open', [url]];
  spawn(cmd, args, { stdio: 'ignore', detached: true }).on('error', () => { }).unref();
});

// Keep styles/ in sync while you edit, so `git diff` shows the built result.
let timer;
function rebuild() {
  const { built, errors } = buildAll();
  for (const { src, changed } of built) if (changed) console.log(`✎ styles/${src.file}`);
  for (const e of errors) console.error(`✗ ${e}`);
}
watch(SRC_DIR, { recursive: true }, () => {
  clearTimeout(timer);
  timer = setTimeout(rebuild, 50);
});
