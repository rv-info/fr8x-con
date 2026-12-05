import { test, expect } from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';

const VIEWPORTS = [
  { width: 320, height: 568 },
  { width: 360, height: 800 },
  { width: 375, height: 812 },
  { width: 390, height: 844 },
  { width: 414, height: 915 },
  { width: 430, height: 932 },
  { width: 600, height: 960 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1280, height: 800 },
  { width: 1440, height: 900 },
  { width: 1920, height: 1080 },
];

const ROUTES = ['/login', '/register', '/godfather/login', '/privacy', '/terms', '/sitemap', '/download'];
const STICKY_HEADER_ROUTES = new Set(['/privacy', '/terms']);
const SCREENSHOT_DIR = path.join(
  'C:',
  'Users',
  'RajatKumarRai',
  '.gemini',
  'antigravity',
  'brain',
  'd1edd030-838c-4a6a-bda9-ca000de04e5d',
  'scratch',
  'pw_screenshots'
);
const PHASE_TAG = process.env.PW_PHASE || 'baseline';
const CAPTURE_WIDTHS = new Set([320, 390, 768, 1920]);

test.describe('FR8X 12-Viewport Responsive & Layout Audit', () => {
  test.beforeAll(() => {
    fs.mkdirSync(SCREENSHOT_DIR, { recursive: true });
  });

  for (const route of ROUTES) {
    for (const vp of VIEWPORTS) {
      test(`${route} @ ${vp.width}x${vp.height}`, async ({ page }) => {
        const failedRequests: string[] = [];
        page.on('response', (res) => {
          if (res.status() >= 400 && !res.url().includes('favicon')) {
            failedRequests.push(`${res.status()} ${res.url()}`);
          }
        });

        await page.setViewportSize({ width: vp.width, height: vp.height });
        await page.goto(route, { waitUntil: 'load' });
        await page.waitForTimeout(350);

        // 1. No unintended horizontal page overflow
        const metrics = await page.evaluate(() => {
          const docEl = document.documentElement;
          const overflowEls: string[] = [];
          const vw = window.innerWidth;
          for (const el of Array.from(document.querySelectorAll('input, button, select, textarea, h1, h2'))) {
            const r = el.getBoundingClientRect();
            const cs = getComputedStyle(el);
            if (cs.display === 'none' || cs.visibility === 'hidden' || r.width === 0) continue;
            if (r.right > vw + 2 || r.left < -2) {
              overflowEls.push(`${el.tagName}.${el.className}(${Math.round(r.left)}..${Math.round(r.right)})`);
            }
          }

          // Check leading-icon overlap inside input wrappers
          const iconOverlaps: string[] = [];
          for (const inp of Array.from(document.querySelectorAll('input:not([type="checkbox"]):not([type="radio"])'))) {
            const r = inp.getBoundingClientRect();
            const cs = getComputedStyle(inp);
            if (cs.display === 'none' || r.width === 0) continue;
            const padLeft = parseFloat(cs.paddingLeft) || 0;
            const parent = inp.parentElement;
            if (!parent) continue;
            const svg = parent.querySelector('svg');
            if (svg) {
              const sr = svg.getBoundingClientRect();
              // Left icon sits near the left edge of the input
              if (sr.width > 0 && sr.left >= r.left - 2 && sr.left < r.left + 32) {
                const iconRightOffset = sr.right - r.left;
                if (padLeft < iconRightOffset + 4) {
                  iconOverlaps.push(`${inp.id || inp.getAttribute('type')}: padLeft=${padLeft}px < iconRight=${Math.round(iconRightOffset)}px`);
                }
              }
            }
          }

          const legacyLogos = Array.from(document.querySelectorAll('img'))
            .map((img) => img.getAttribute('src') || '')
            .filter((src) => src.includes('logo_primary.png') || src.includes('FR8X ICON.png'));

          return {
            scrollWidth: docEl.scrollWidth,
            innerWidth: vw,
            overflowEls,
            iconOverlaps,
            legacyLogos,
          };
        });

        let headerAfterScroll: { exists: boolean; top: number; height: number } | null = null;
        if (STICKY_HEADER_ROUTES.has(route)) {
          await page.evaluate(() => window.scrollTo(0, 400));
          await page.waitForTimeout(100);
          headerAfterScroll = await page.evaluate(() => {
            const h = document.querySelector('header');
            if (!h) return { exists: false, top: -999, height: 0 };
            const r = h.getBoundingClientRect();
            return { exists: true, top: Math.round(r.top), height: Math.round(r.height) };
          });
        }

        if (CAPTURE_WIDTHS.has(vp.width)) {
          const safeRoute = route.replace(/\//g, '_').replace(/^_/, '') || 'home';
          await page.screenshot({
            path: path.join(SCREENSHOT_DIR, `${PHASE_TAG}_${safeRoute}_${vp.width}x${vp.height}.png`),
            fullPage: false,
          });
        }

        expect(failedRequests, `HTTP >=400 errors on ${route}`).toEqual([]);
        expect(metrics.legacyLogos, `Outdated logo asset on ${route}`).toEqual([]);
        expect(metrics.scrollWidth, `Horizontal overflow on ${route} @ ${vp.width}px`).toBeLessThanOrEqual(metrics.innerWidth + 1);
        expect(metrics.overflowEls, `Overflowing elements on ${route} @ ${vp.width}px`).toEqual([]);
        expect(metrics.iconOverlaps, `Icon-over-text overlap on ${route} @ ${vp.width}px`).toEqual([]);
        if (headerAfterScroll) {
          expect(headerAfterScroll.exists, `Missing <header> on ${route}`).toBe(true);
          expect(headerAfterScroll.top, `Sticky header scrolled off-screen on ${route} @ ${vp.width}px`).toBeGreaterThanOrEqual(-1);
          expect(headerAfterScroll.top, `Sticky header offset wrong on ${route} @ ${vp.width}px`).toBeLessThanOrEqual(2);
          expect(headerAfterScroll.height, `Header too tall on ${route} @ ${vp.width}px`).toBeLessThanOrEqual(68);
        }
      });
    }
  }
});
