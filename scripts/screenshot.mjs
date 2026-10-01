#!/usr/bin/env node
// Dev tool: screenshot a page of the running app, optionally signed in as a demo account.
// Usage: node scripts/screenshot.mjs <path> <out.png> [--as student|company|alex] [--width 1440] [--height 1024]
//        [--dpr 2] [--full] [--click "<css selector>"] [--wait 400]
// Requires the dev servers (web :5173 → api :4000) to be running.
import { chromium } from '@playwright/test';

const BASE = process.env.APP_URL ?? 'http://localhost:5173';
const DEMO_PASSWORD = process.env.DEMO_PASSWORD ?? 'skillbridge';
const ACCOUNTS = {
  student: 'student@skillbridge.dev',
  company: 'company@skillbridge.dev',
  alex: 'alex@skillbridge.dev',
};

function parseArgs(argv) {
  const [path, out, ...rest] = argv;
  if (!path || !out) {
    console.error('Usage: node scripts/screenshot.mjs <path> <out.png> [--as student|company|alex] [--width 1440] [--dpr 2] [--full]');
    process.exit(1);
  }
  const opts = { path, out, as: null, width: 1440, height: 1024, dpr: 2, full: false, click: null, wait: 400 };
  for (let i = 0; i < rest.length; i++) {
    const flag = rest[i];
    const value = rest[i + 1];
    if (flag === '--full') opts.full = true;
    else if (flag === '--as') (opts.as = value), i++;
    else if (flag === '--width') (opts.width = Number(value)), i++;
    else if (flag === '--height') (opts.height = Number(value)), i++;
    else if (flag === '--dpr') (opts.dpr = Number(value)), i++;
    else if (flag === '--click') (opts.click = value), i++;
    else if (flag === '--wait') (opts.wait = Number(value)), i++;
  }
  return opts;
}

const opts = parseArgs(process.argv.slice(2));
const browser = await chromium.launch();
try {
  const context = await browser.newContext({
    viewport: { width: opts.width, height: opts.height },
    deviceScaleFactor: opts.dpr,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (err) => errors.push(err.message));
  page.on('console', (msg) => {
    if (msg.type() === 'error') errors.push(`console: ${msg.text()}`);
  });
  if (opts.as) {
    const email = ACCOUNTS[opts.as] ?? opts.as;
    const res = await page.request.post(`${BASE}/api/auth/login`, {
      data: { email, password: DEMO_PASSWORD },
      headers: { Origin: BASE },
    });
    if (!res.ok()) throw new Error(`login as ${email} failed: ${res.status()} ${await res.text()}`);
  }
  await page.goto(`${BASE}${opts.path}`, { waitUntil: 'networkidle' });
  if (opts.click) {
    await page.click(opts.click);
    await page.waitForLoadState('networkidle');
  }
  await page.waitForTimeout(opts.wait);
  await page.screenshot({ path: opts.out, fullPage: opts.full });
  console.log(`saved ${opts.out} (${opts.width}px @${opts.dpr}x${opts.full ? ', full page' : ''})`);
  if (errors.length) console.log('page errors:', errors);
} finally {
  await browser.close();
}
