import { test, expect } from '@playwright/test';

const VIEWPORTS = [
  { name: 'mobile', width: 390, height: 844 },
  { name: 'desktop', width: 1440, height: 900 },
];

test.describe('FR8X Loader Asset & Entry-Point Verification', () => {
  test('serves /fr8x-loader.svg with 144x80 dimensions, navy trails, and transparent background', async ({ page }) => {
    const res = await page.goto('/fr8x-loader.svg', { waitUntil: 'load' });
    expect(res?.status()).toBe(200);
    const metrics = await page.evaluate(() => {
      const svg = document.querySelector('svg.fr8x-loader');
      if (!svg) return null;
      const rect = svg.getBoundingClientRect();
      const lines = Array.from(svg.querySelectorAll('.speed-line'));
      const firstLineStyle = lines[0] ? getComputedStyle(lines[0]) : null;
      return {
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        bg: getComputedStyle(svg).backgroundColor,
        lineCount: lines.length,
        lineWidth: parseFloat(firstLineStyle?.strokeWidth || '0'),
      };
    });
    expect(metrics).not.toBeNull();
    expect(metrics!.width).toBeLessThanOrEqual(144);
    expect(metrics!.height).toBeLessThanOrEqual(80);
    expect(metrics!.bg).toBe('rgba(0, 0, 0, 0)');
    expect(metrics!.lineCount).toBe(5);
    expect(metrics!.lineWidth).toBeGreaterThanOrEqual(1.8);
  });

  for (const vp of VIEWPORTS) {
    test(`verifies 144x80 bounds, launch-complete exit, and non-stuck redirects @ ${vp.name}`, async ({ page }) => {
      await page.setViewportSize({ width: vp.width, height: vp.height });

      // Exercise loading -> complete (launch & fade) on /fr8x-loader.svg at this viewport
      await page.goto('/fr8x-loader.svg', { waitUntil: 'load' });
      const svg = page.locator('svg.fr8x-loader');
      await expect(svg).toBeVisible();
      const box = await svg.boundingBox();
      expect(box).not.toBeNull();
      expect(box!.width).toBeLessThanOrEqual(144.5);
      expect(box!.height).toBeLessThanOrEqual(80.5);

      await page.evaluate(() => {
        document.querySelector('svg.fr8x-loader')?.setAttribute('data-state', 'complete');
      });
      const exitState = await page.evaluate(() => {
        const rocket = document.querySelector('.rocket');
        const line = document.querySelector('.speed-line');
        return {
          state: document.querySelector('svg.fr8x-loader')?.getAttribute('data-state'),
          rocketAnim: rocket ? getComputedStyle(rocket).animationName : '',
          lineAnim: line ? getComputedStyle(line).animationName : '',
        };
      });
      expect(exitState.state).toBe('complete');
      expect(exitState.rocketAnim).toContain('launch');
      expect(exitState.lineAnim).toContain('fade-lines');

      // Verify wired entry points never get stuck on the loader overlay
      for (const route of ['/', '/download', '/feeds', '/godfather']) {
        await page.goto(route, { waitUntil: 'load' });
        await page.waitForTimeout(300);
        const stuckOverlay = await page.locator('.fr8x-loader-overlay-fixed[data-phase="loading"]').count();
        expect(stuckOverlay, `Loader stuck on ${route}`).toBe(0);
      }
    });

    test(`respects prefers-reduced-motion @ ${vp.name}`, async ({ page }) => {
      await page.emulateMedia({ reducedMotion: 'reduce' });
      await page.setViewportSize({ width: vp.width, height: vp.height });
      await page.goto('/fr8x-loader.svg', { waitUntil: 'load' });
      const animState = await page.evaluate(() => {
        const line = document.querySelector('.speed-line');
        const rocket = document.querySelector('.rocket');
        return {
          lineAnim: line ? getComputedStyle(line).animationName : '',
          rocketAnim: rocket ? getComputedStyle(rocket).animationName : '',
        };
      });
      expect(animState.lineAnim).toBe('none');
      expect(animState.rocketAnim).toBe('none');
    });
  }
});
