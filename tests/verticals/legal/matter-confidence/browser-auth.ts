import type { Page } from '@playwright/test';

export async function accessTokenFromPage(page: Page): Promise<string> {
  return page.evaluate(() => {
    const stored = window.localStorage.getItem('ominsights_auth');
    if (!stored) {
      throw new Error('Missing ominsights_auth storage');
    }
    const parsed = JSON.parse(stored);
    return parsed.access_token;
  });
}
