import path from 'node:path';
import type { AuthContextDefinition, AuthContextKey } from './types';

export const AUTH_STATE_DIR = path.resolve(process.cwd(), 'tests/responsive/.auth');

export const AUTH_CONTEXTS: Record<AuthContextKey, AuthContextDefinition> = {
  guest: {
    key: 'guest',
    label: 'Guest',
    storageStatePath: path.join(AUTH_STATE_DIR, 'guest.json'),
  },
  'owner-with-business': {
    key: 'owner-with-business',
    label: 'Owner with business',
    storageStatePath: path.join(AUTH_STATE_DIR, 'owner-with-business.json'),
    requiredEnv: ['E2E_OWNER_EMAIL', 'E2E_OWNER_PASSWORD'],
  },
  'owner-without-business': {
    key: 'owner-without-business',
    label: 'Owner without business',
    storageStatePath: path.join(AUTH_STATE_DIR, 'owner-without-business.json'),
    requiredEnv: ['E2E_OWNER_NO_BUSINESS_EMAIL', 'E2E_OWNER_NO_BUSINESS_PASSWORD'],
  },
  admin: {
    key: 'admin',
    label: 'Admin',
    storageStatePath: path.join(AUTH_STATE_DIR, 'admin.json'),
    requiredEnv: ['E2E_ADMIN_EMAIL', 'E2E_ADMIN_PASSWORD'],
  },
};

