// Renders one page in a headless browser, for pages whose prices are drawn by JavaScript.
// Use only when scripts/part-08/pricing_cache.py returns no prices for the page.
// Saves the rendered HTML and visible text to .work/part-08/pricing/cache/<key>/ (a new folder),
// with meta.json. A 401/403/429 or a robot check is recorded in refused.json and stops the host.
// Usage: .work/with-browser.sh .work/with-node.sh node scripts/part-08/pricing_render.mjs <key> <url>
import { chromium } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const [key, url] = process.argv.slice(2);
const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), '..', '..');
const base = path.join(root, '.work', 'part-08', 'pricing');
const folder = path.join(base, 'cache', key);
const refusedPath = path.join(base, 'refused.json');
const refused = fs.existsSync(refusedPath) ? JSON.parse(fs.readFileSync(refusedPath, 'utf8')) : {};
const host = new URL(url).host;
if (refused[host]) { console.error(`skip ${host}: refused earlier`); process.exit(2); }
if (fs.existsSync(path.join(folder, 'meta.json'))) { console.log(fs.readFileSync(path.join(folder, 'meta.json'), 'utf8')); process.exit(0); }
fs.mkdirSync(folder, { recursive: true });
const b = await chromium.launch({ executablePath: '/usr/bin/google-chrome', args: ['--no-sandbox'] });
const p = await b.newPage({ userAgent: 'internet-research/1.0', viewport: { width: 1280, height: 2000 } });
let status = 0;
try {
  const r = await p.goto(url, { waitUntil: 'domcontentloaded', timeout: 60000 });
  status = r ? r.status() : 0;
  await p.waitForTimeout(8000);
} catch (e) { console.error('load error', e.message); }
const finalUrl = p.url();
const html = await p.content();
const text = await p.evaluate(() => document.body ? document.body.innerText : '');
await b.close();
const low = (html.slice(0, 40000) + text.slice(0, 5000)).toLowerCase();
const robot = [401, 403, 429].includes(status) || ['captcha', 'are you a robot', 'access denied', 'just a moment...', 'attention required', 'verify you are human'].some((h) => low.includes(h));
fs.writeFileSync(path.join(folder, 'rendered.html'), html);
fs.writeFileSync(path.join(folder, 'rendered.txt'), text);
const meta = { url, final_url: finalUrl, status, rendered: true, retrieved: new Date().toISOString().slice(0, 19) + 'Z', file: 'rendered.txt', ok: status >= 200 && status < 400 && !robot };
fs.writeFileSync(path.join(folder, 'meta.json'), JSON.stringify(meta, null, 1));
if (robot) {
  refused[host] = { reason: `HTTP ${status}${robot ? ' or robot check (rendered)' : ''}`, url, date: meta.retrieved };
  fs.writeFileSync(refusedPath, JSON.stringify(refused, null, 1));
  console.error(`REFUSED ${host}`);
}
console.log(JSON.stringify(meta));
