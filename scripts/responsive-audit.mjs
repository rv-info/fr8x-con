#!/usr/bin/env node
/**
 * FR8X Reusable Responsive Audit Script (Zero extra deps — uses existing @playwright/test)
 * Usage:
 *   node scripts/responsive-audit.mjs --url http://localhost:3000/login
 *   node scripts/responsive-audit.mjs --url https://con.fr8x.in/login --widths 320,390,768,1440
 *
 * Strictly read-only: never clears cookies, never submits forms, never mutates data.
 */
import { chromium } from '@playwright/test';

const args = process.argv.slice(2);
function getArg(name, fallback) {
  const idx = args.indexOf(name);
  return idx !== -1 && args[idx + 1] ? args[idx + 1] : fallback;
}

const targetUrl = getArg('--url', 'http://localhost:3000/login');
const widthsArg = getArg('--widths', '320,360,375,390,414,768,1024,1280,1440,1920');
const widths = widthsArg
  .split(',')
  .map((w) => Number(w.trim()))
  .filter((n) => Number.isFinite(n) && n >= 280);

const browser = await chromium.launch({ headless: true });
const results = [];

try {
  for (const width of widths) {
    const height = width < 768 ? 844 : 900;
    const context = await browser.newContext({ viewport: { width, height } });
    const page = await context.newPage();
    const consoleErrors = [];
    const failedRequests = [];

    page.on('console', (msg) => {
      if (msg.type() === 'error') consoleErrors.push(msg.text());
    });
    page.on('response', (res) => {
      if (res.status() >= 400) failedRequests.push(`${res.status()} ${res.url()}`);
    });

    await page.goto(targetUrl, { waitUntil: 'networkidle', timeout: 30_000 }).catch(() => {});
    await page.waitForTimeout(300);

    const metrics = await page.evaluate(() => {
      const doc = document.documentElement;
      const body = document.body;
      const scrollWidth = doc.scrollWidth;
      const clientWidth = doc.clientWidth;
      const overflowX = scrollWidth > clientWidth;

      const clipped = [];
      const narrowWrap = [];
      const vw = window.innerWidth;

      for (const el of Array.from(document.querySelectorAll('button, a, input, select, span, small, p, b, strong'))) {
        const rect = el.getBoundingClientRect();
        if (rect.width === 0 || rect.height === 0) continue;
        const style = window.getComputedStyle(el);
        if (style.display === 'none' || style.visibility === 'hidden' || style.opacity === '0') continue;

        if (rect.right > vw + 2) {
          clipped.push({
            tag: el.tagName.toLowerCase(),
            text: (el.textContent || '').trim().slice(0, 32),
            right: Math.round(rect.right),
            vw,
          });
        }
        if (rect.width > 0 && rect.width < 28 && rect.height > 44 && (el.textContent || '').trim().length > 4) {
          narrowWrap.push({
            tag: el.tagName.toLowerCase(),
            text: (el.textContent || '').trim().slice(0, 32),
            w: Math.round(rect.width),
            h: Math.round(rect.height),
          });
        }
      }

      const bodyStyle = window.getComputedStyle(body);
      return {
        scrollWidth,
        clientWidth,
        overflowX,
        bodyFontFamily: bodyStyle.fontFamily,
        bodyFontSize: bodyStyle.fontSize,
        clippedCount: clipped.length,
        clippedSample: clipped.slice(0, 5),
        narrowWrapCount: narrowWrap.length,
        narrowWrapSample: narrowWrap.slice(0, 5),
      };
    });

    results.push({ width, ...metrics, consoleErrors: consoleErrors.length, failedRequests: failedRequests.length });
    await context.close();
  }
} finally {
  await browser.close();
}

console.log(JSON.stringify({ targetUrl, results }, null, 2));
