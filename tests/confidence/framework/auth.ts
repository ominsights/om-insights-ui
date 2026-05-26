import fs from 'node:fs';
import { ensureAuthDir } from './suite-config';
import { AUTH_STORAGE_KEY, type ConfidenceBaseConfig, type QaIdentity } from './types';
import type { ApiClient } from './api-client';

export async function ensureQaBusinessIdentity(config: ConfidenceBaseConfig, client: ApiClient): Promise<QaIdentity> {
  let identity = await registerQaUser(config, client).catch(async (error) => {
    if (isAlreadyExistsError(error)) {
      return client.login(config.ownerEmail, config.ownerPassword, config);
    }
    throw error;
  });

  let me = await client.authMe(identity.accessToken, config);
  let user = normalizeUser(me?.user || identity.user);
  let businessId = user.business_id || me?.business?.business_id || null;

  if (!businessId) {
    const registered = await client.apiRequest('/businesses/register', {
      body: {
        area: config.qaBusinessArea,
        business_name: config.qaBusinessName,
        city: config.qaBusinessCity,
        domain: config.qaBusinessDomain,
        email: config.ownerEmail,
        owner_name: config.ownerName,
        phone: `+91${config.ownerPhone}`,
        subdomain: config.qaBusinessSubdomain,
      },
      config,
      method: 'POST',
      token: identity.accessToken,
    });
    const data = registered?.data ?? registered;
    identity = {
      accessToken: data.access_token || identity.accessToken,
      businessId: data.business_id,
      refreshToken: data.refresh_token || identity.refreshToken,
      user,
      userId: user.user_id || user.id,
    };
    me = await client.authMe(identity.accessToken, config);
    user = normalizeUser(me?.user || user);
    businessId = data.business_id || user.business_id || me?.business?.business_id;
  }

  if (!businessId) {
    throw new Error('QA identity setup did not produce a business_id.');
  }

  const finalIdentity = {
    accessToken: identity.accessToken,
    businessId,
    refreshToken: identity.refreshToken,
    user: { ...user, business_id: businessId },
    userId: String(user.user_id || user.id),
  };
  writeStorageState(config, finalIdentity);
  return finalIdentity;
}

async function registerQaUser(config: ConfidenceBaseConfig, client: ApiClient): Promise<QaIdentity> {
  const response = await client.apiRequest('/auth/register', {
    body: {
      email: config.ownerEmail,
      name: config.ownerName,
      password: config.ownerPassword,
      phone: `+91${config.ownerPhone}`,
    },
    config,
    method: 'POST',
  });
  const tokens = client.extractTokenData(response);
  const user = normalizeUser(tokens.user);
  return {
    accessToken: tokens.accessToken,
    businessId: user.business_id || '',
    refreshToken: tokens.refreshToken,
    user,
    userId: String(user.user_id || user.id),
  };
}

function writeStorageState(config: ConfidenceBaseConfig, identity: QaIdentity): void {
  ensureAuthDir(config);
  const origin = new URL(config.uiBaseUrl).origin;
  const authValue = {
    access_token: identity.accessToken,
    refresh_token: identity.refreshToken,
    user: identity.user,
  };
  fs.writeFileSync(
    config.authStatePath,
    JSON.stringify(
      {
        cookies: [],
        origins: [
          {
            localStorage: [{ name: AUTH_STORAGE_KEY, value: JSON.stringify(authValue) }],
            origin,
          },
        ],
      },
      null,
      2
    )
  );
}

function normalizeUser(user: any): any {
  const userId = user?.id || user?.user_id || user?.sub;
  return {
    ...user,
    id: userId,
    is_verified: user?.is_verified ?? true,
    role: user?.role || 'business_owner',
    user_id: userId,
  };
}

function isAlreadyExistsError(error: unknown): boolean {
  const message = String((error as any)?.message || error);
  return /EMAIL_EXISTS|PHONE_EXISTS|already exists|409/i.test(message);
}
