// node screenshot.mjs <url> [label] [actions]
// actions: comma list of  click:<selector> | wait:<ms> | scroll:<selector>:<px>
// Uses `puppeteer` if installed, else `puppeteer-core` from $PUPPETEER_DIR with the cached Chrome.
import { mkdir, readdir } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { homedir } from 'node:os';
import { join } from 'node:path';

const [url = 'http://localhost:3000', label = '', actions = ''] = process.argv.slice(2);

let puppeteer, launchOpts = { headless: true };
try {
  puppeteer = (await import('puppeteer')).default;
} catch {
  const req = createRequire(join(process.env.PUPPETEER_DIR || process.cwd(), 'package.json'));
  puppeteer = req('puppeteer-core');
  const base = join(homedir(), '.cache/puppeteer/chrome');
  const ver = (await readdir(base)).sort().pop();
  launchOpts.executablePath = join(base, ver, 'chrome-mac-arm64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing');
}

const outDir = join(process.cwd(), 'temporary screenshots');
await mkdir(outDir, { recursive: true });
const n = (await readdir(outDir)).filter(f => /^screenshot-\d+/.test(f)).map(f => +f.match(/\d+/)[0]).reduce((a, b) => Math.max(a, b), 0) + 1;
const out = join(outDir, `screenshot-${n}${label ? '-' + label : ''}.png`);

const browser = await puppeteer.launch(launchOpts);
const page = await browser.newPage();
const [vw, vh] = (process.env.VIEWPORT || '390x844').split('x').map(Number);
await page.setViewport({ width: vw, height: vh, deviceScaleFactor: 2, isMobile: true, hasTouch: true });
await page.goto(url, { waitUntil: 'networkidle0' });
await new Promise(r => setTimeout(r, 1200));
for (const step of actions.split(',').filter(Boolean)) {
  const [kind, ...rest] = step.split(':');
  if (kind === 'wait') await new Promise(r => setTimeout(r, +rest[0]));
  if (kind === 'click') await page.click(rest.join(':'));
  if (kind === 'scroll') await page.evaluate((s, y) => document.querySelector(s).scrollTo(0, y), rest[0], +rest[1]);
}
await page.screenshot({ path: out });
await browser.close();
console.log(out);
