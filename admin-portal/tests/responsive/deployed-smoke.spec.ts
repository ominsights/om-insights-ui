import { expect, test } from '@playwright/test';
import { parseResponsiveArgs } from './args';

const args = parseResponsiveArgs();
const deepLinks = ['/my/chat', '/my/business/documents', '/my/dashboard', '/admin/dashboard'];

test.describe('deployed smoke', () => {
  test('app shell and deep links return index HTML', async ({ page, request }) => {
    const consoleErrors: string[] = [];
    const failedRequests: string[] = [];

    page.on('console', (message) => {
      const text = message.text();
      if (message.type() === 'error' && /cors|mixed content|failed to load module|module script/i.test(text)) {
        consoleErrors.push(text);
      }
    });
    page.on('requestfailed', (request) => {
      const url = request.url();
      if (!url.startsWith('data:')) {
        failedRequests.push(`${request.method()} ${url}: ${request.failure()?.errorText ?? 'unknown'}`);
      }
    });

    await page.goto('/', { waitUntil: 'networkidle' });
    await expect(page.locator('body')).toBeVisible();

    for (const link of deepLinks) {
      const response = await request.get(`${args.baseUrl}${link}`);
      expect(response.status(), link).toBeLessThan(500);
      const text = await response.text();
      expect(text, link).toContain('<app-root');
    }

    const assetUrls = await page.evaluate(() =>
      Array.from(document.querySelectorAll<HTMLScriptElement | HTMLLinkElement>('script[src], link[rel="stylesheet"][href]'))
        .map((element) => ('src' in element ? element.src : element.href))
        .filter(Boolean)
    );

    for (const assetUrl of assetUrls) {
      const response = await request.get(assetUrl);
      expect(response.status(), assetUrl).toBe(200);
    }

    if (process.env['EXPECTED_API_ORIGIN']) {
      const observedApi = await page.evaluate(() => {
        const entries = performance.getEntriesByType('resource') as PerformanceResourceTiming[];
        const api = entries.find((entry) => entry.name.includes('/v1/'));
        return api ? new URL(api.name).origin : null;
      });
      if (observedApi) {
        expect(observedApi).toBe(process.env['EXPECTED_API_ORIGIN']);
      }
    }

    expect(consoleErrors).toEqual([]);
    expect(failedRequests).toEqual([]);
  });
});
