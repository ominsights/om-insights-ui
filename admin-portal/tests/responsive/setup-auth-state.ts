import fs from 'node:fs';
import path from 'node:path';
import { chromium, type BrowserContext, type Page } from '@playwright/test';
import { AUTH_CONTEXTS, AUTH_STATE_DIR } from './auth-contexts';
import { parseResponsiveArgs } from './args';
import type { AuthContextKey } from './types';

const STORAGE_KEY = 'ominsights_auth';

interface MockUserInput {
  id: string;
  email: string;
  name: string;
  role: 'business_owner' | 'admin';
  business_id?: string;
}

function storageStateFor(origin: string, user?: MockUserInput): BrowserContext['storageState'] extends () => Promise<infer T> ? T : never {
  if (!user) {
    return { cookies: [], origins: [] } as any;
  }

  const authValue = {
    user: {
      ...user,
      is_verified: true,
      created_at: '2026-01-01T00:00:00Z',
      last_login: '2026-05-01T12:00:00Z',
    },
    access_token: `mock-access-token-${user.id}`,
    refresh_token: `mock-refresh-token-${user.id}`,
  };

  return {
    cookies: [],
    origins: [
      {
        origin,
        localStorage: [{ name: STORAGE_KEY, value: JSON.stringify(authValue) }],
      },
    ],
  } as any;
}

function mockUserFor(key: AuthContextKey): MockUserInput | undefined {
  switch (key) {
    case 'owner-with-business':
      return {
        id: 'user_owner_001',
        email: 'owner.responsive@example.test',
        name: 'Responsive Owner With An Intentionally Long Display Name',
        role: 'business_owner',
        business_id: 'biz_demo_001',
      };
    case 'owner-without-business':
      return {
        id: 'user_owner_no_business_001',
        email: 'owner.no.business@example.test',
        name: 'Owner Without Business',
        role: 'business_owner',
      };
    case 'admin':
      return {
        id: 'user_admin_001',
        email: 'admin.responsive@example.test',
        name: 'Responsive Admin',
        role: 'admin',
      };
    default:
      return undefined;
  }
}

async function loginAndSaveState(
  page: Page,
  baseUrl: string,
  email: string,
  password: string,
  outputPath: string
): Promise<void> {
  await page.goto(`${baseUrl}/login`);
  await page.getByLabel(/email/i).fill(email);
  await page.getByLabel(/password/i).fill(password);
  await page.getByRole('button', { name: /login|sign in/i }).click();
  await page.waitForLoadState('networkidle');
  await page.context().storageState({ path: outputPath });
}

async function main(): Promise<void> {
  const args = parseResponsiveArgs();
  fs.mkdirSync(AUTH_STATE_DIR, { recursive: true });
  const origin = new URL(args.baseUrl).origin;

  if (args.mode === 'mock') {
    for (const context of Object.values(AUTH_CONTEXTS)) {
      fs.writeFileSync(
        context.storageStatePath,
        JSON.stringify(storageStateFor(origin, mockUserFor(context.key)), null, 2)
      );
    }
    console.log(`Mock auth states written to ${path.relative(process.cwd(), AUTH_STATE_DIR)}`);
    return;
  }

  for (const context of Object.values(AUTH_CONTEXTS)) {
    if (context.key === 'guest') {
      fs.writeFileSync(context.storageStatePath, JSON.stringify({ cookies: [], origins: [] }, null, 2));
      continue;
    }

    const missing = (context.requiredEnv ?? []).filter((name) => !process.env[name]);
    if (missing.length > 0) {
      throw new Error(`${context.label} auth requires env vars: ${missing.join(', ')}`);
    }
  }

  const browser = await chromium.launch();
  try {
    const loginPairs: Array<[AuthContextKey, string, string]> = [
      ['owner-with-business', 'E2E_OWNER_EMAIL', 'E2E_OWNER_PASSWORD'],
      ['owner-without-business', 'E2E_OWNER_NO_BUSINESS_EMAIL', 'E2E_OWNER_NO_BUSINESS_PASSWORD'],
      ['admin', 'E2E_ADMIN_EMAIL', 'E2E_ADMIN_PASSWORD'],
    ];

    for (const [key, emailEnv, passwordEnv] of loginPairs) {
      const context = await browser.newContext();
      const page = await context.newPage();
      await loginAndSaveState(
        page,
        args.baseUrl,
        process.env[emailEnv] as string,
        process.env[passwordEnv] as string,
        AUTH_CONTEXTS[key].storageStatePath
      );
      await context.close();
    }
  } finally {
    await browser.close();
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});

