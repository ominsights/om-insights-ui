/**
 * API Constants
 * Shared URL fragments for UI request behavior. Loading interceptor treats
 * these endpoints as background or inline-spinner flows, not page-level loads.
 */

export const SILENT_LOADING_URL_PATTERNS = [
  '/sessions/',
  '/sessions',
  '/auth/refresh',
  '/me/storage',
  '/query',
  '/documents/search',
] as const;
