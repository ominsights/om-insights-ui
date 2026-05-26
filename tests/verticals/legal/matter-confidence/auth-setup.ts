import fs from 'node:fs';
import { apiRequest, authMe, extractTokenData, login } from './api';
import { AUTH_STORAGE_KEY, ensureAuthDir, type MatterConfidenceConfig } from './config';

export interface QaIdentity {
  accessToken: string;
  businessId: string;
  refreshToken: string;
  user: any;
  userId: string;
}

export async function ensureQaLegalIdentity(config: MatterConfidenceConfig): Promise<QaIdentity> {
  let identity = await registerQaUser(config).catch(async (error) => {
    if (isAlreadyExistsError(error)) {
      return login(config.ownerEmail, config.ownerPassword, config);
    }
    throw error;
  });

  let me = await authMe(identity.accessToken, config);
  let user = normalizeUser(me?.user || identity.user);
  let businessId = user.business_id || me?.business?.business_id || null;

  if (!businessId) {
    const registered = await apiRequest('/businesses/register', {
      body: {
        area: 'Shivajinagar',
        business_name: config.qaBusinessName,
        city: 'Pune',
        domain: 'legal',
        email: config.ownerEmail,
        owner_name: config.ownerName,
        phone: `+91${config.ownerPhone}`,
        subdomain: 'litigation',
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
    me = await authMe(identity.accessToken, config);
    user = normalizeUser(me?.user || user);
    businessId = data.business_id || user.business_id || me?.business?.business_id;
  }

  if (!businessId) {
    throw new Error('QA identity setup did not produce a legal business_id.');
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

async function registerQaUser(config: MatterConfidenceConfig): Promise<QaIdentity> {
  const response = await apiRequest('/auth/register', {
    body: {
      email: config.ownerEmail,
      name: config.ownerName,
      password: config.ownerPassword,
      phone: `+91${config.ownerPhone}`,
    },
    config,
    method: 'POST',
  });
  const tokens = extractTokenData(response);
  const user = normalizeUser(tokens.user);
  return {
    accessToken: tokens.accessToken,
    businessId: user.business_id || '',
    refreshToken: tokens.refreshToken,
    user,
    userId: String(user.user_id || user.id),
  };
}

function writeStorageState(config: MatterConfidenceConfig, identity: QaIdentity): void {
  ensureAuthDir();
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
