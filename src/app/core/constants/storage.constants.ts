/**
 * Storage Constants
 * Browser storage keys used by auth and Ask AI session caches. Keep identity-
 * scoped keys here so cross-tab and cross-business state does not collide.
 */

export const AUTH_STORAGE_KEY = 'ominsights_auth';
export const AUTH_EVENT_KEY = 'ominsights_auth_event';
export const AUTH_CHANNEL = 'ominsights_auth_channel';

export const CHAT_SESSION_STORAGE_KEY_PREFIX = 'om_chat_sessions';
export const LEGACY_CHAT_SESSION_STORAGE_KEY = 'om_chat_sessions';
export const CHAT_SESSION_EVENT_KEY = 'om_chat_sessions_event';
export const CHAT_SESSION_CHANNEL = 'om_chat_sessions_channel';
