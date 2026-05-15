import fs from 'node:fs';
import path from 'node:path';
import { expect, test } from '@playwright/test';
import { AUTH_CONTEXTS } from './auth-contexts';
import { RESPONSIVE_ROUTES } from './routes';
import { RESPONSIVE_VIEWPORTS } from './viewports';
import { parseResponsiveArgs } from './args';
import { installMockApi } from './mock-api';
import type { ResponsiveRouteCase, ResponsiveViewport, RouteState } from './types';

const args = parseResponsiveArgs();

function screenshotPath(route: ResponsiveRouteCase, state: RouteState, viewport: ResponsiveViewport): string {
  const stateSuffix = state === 'default' ? '' : `_${state}`;
  return path.resolve(
    process.cwd(),
    'screenshots',
    args.set,
    `${route.slug}${stateSuffix}_${viewport.width}x${viewport.height}.png`
  );
}

async function disableAnimations(page: any): Promise<void> {
  await page.addStyleTag({
    content: `
      *, *::before, *::after {
        animation-duration: 0s !important;
        animation-delay: 0s !important;
        transition-duration: 0s !important;
        transition-delay: 0s !important;
        scroll-behavior: auto !important;
      }
    `,
  });
}

async function assertNoHorizontalOverflow(page: any): Promise<void> {
  const result = await page.evaluate(() => {
    const root = document.documentElement;
    const body = document.body;
    const overflow = Math.max(root.scrollWidth, body.scrollWidth) - window.innerWidth;
    const offenders = Array.from(document.querySelectorAll('body *'))
      .map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          tag: element.tagName.toLowerCase(),
          className: String((element as HTMLElement).className || ''),
          right: rect.right,
          left: rect.left,
          width: rect.width,
        };
      })
      .filter((item) => item.right > window.innerWidth + 1 || item.left < -1)
      .slice(0, 8);

    return { overflow, offenders };
  });

  expect(result, JSON.stringify(result.offenders, null, 2)).toEqual(expect.objectContaining({ overflow: expect.any(Number) }));
  expect(result.overflow, JSON.stringify(result.offenders, null, 2)).toBeLessThanOrEqual(1);
}

async function assertNoClippedOverlay(page: any): Promise<void> {
  const clipped = await page.evaluate(() => {
    const selectors = ['[role="dialog"]', '[aria-modal="true"]', '.modal-backdrop'];
    return selectors.flatMap((selector) =>
      Array.from(document.querySelectorAll(selector)).map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          selector,
          clipped: rect.left < -1 || rect.top < -1 || rect.right > window.innerWidth + 1 || rect.bottom > window.innerHeight + 1,
          rect: { left: rect.left, top: rect.top, right: rect.right, bottom: rect.bottom },
        };
      })
    );
  });

  expect(clipped.filter((item: any) => item.clipped), JSON.stringify(clipped, null, 2)).toEqual([]);
}

async function assertOptInTouchTargets(page: any, viewport: ResponsiveViewport, route: ResponsiveRouteCase): Promise<void> {
  if (!viewport.hasTouch) return;
  const selectors = route.touchTargetSelectors ?? ['[data-responsive-touch-target]'];
  const failures = await page.evaluate((selectorList: string[]) => {
    return selectorList.flatMap((selector) =>
      Array.from(document.querySelectorAll(selector)).map((element) => {
        const rect = element.getBoundingClientRect();
        return {
          selector,
          text: (element.textContent ?? '').trim().slice(0, 40),
          width: rect.width,
          height: rect.height,
          ok: rect.width >= 44 && rect.height >= 44,
        };
      }).filter((item) => !item.ok)
    );
  }, selectors);

  expect(failures, JSON.stringify(failures, null, 2)).toEqual([]);
}

async function assertEscapeClosesOverlay(page: any): Promise<void> {
  const before = await page.locator('[role="dialog"], [aria-modal="true"]').count();
  if (before === 0) return;
  await page.keyboard.press('Escape');
  await page.waitForTimeout(100);
  await expect(page.locator('[role="dialog"], [aria-modal="true"]')).toHaveCount(0);
}

for (const routeCase of RESPONSIVE_ROUTES) {
  for (const state of routeCase.states) {
    for (const viewport of RESPONSIVE_VIEWPORTS) {
      test.describe(`${routeCase.slug}:${state}:${viewport.name}`, () => {
        test.use({
          viewport: { width: viewport.width, height: viewport.height },
          isMobile: viewport.isMobile,
          hasTouch: viewport.hasTouch,
          userAgent: viewport.userAgent,
          storageState: AUTH_CONTEXTS[routeCase.authContext].storageStatePath,
    
        });

        test(`captures ${routeCase.path}`, async ({ page }) => {
          if (args.mode === 'mock') {
            await installMockApi(page, routeCase, state, args.warnUnmatched);
          }

          await page.goto(routeCase.path, { waitUntil: 'domcontentloaded' });
          await page.emulateMedia({ reducedMotion: 'reduce' });
          await disableAnimations(page);
          await page.waitForLoadState('networkidle').catch(() => undefined);
          await page.waitForTimeout(250);

          await assertNoHorizontalOverflow(page);
          await assertNoClippedOverlay(page);
          await assertOptInTouchTargets(page, viewport, routeCase);
          await assertEscapeClosesOverlay(page);

          const output = screenshotPath(routeCase, state, viewport);
          fs.mkdirSync(path.dirname(output), { recursive: true });
          await page.screenshot({ path: output, fullPage: true });
        });
      });
    }
  }
}
