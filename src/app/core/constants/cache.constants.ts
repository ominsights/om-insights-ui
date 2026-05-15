/**
 * Cache Constants
 * Central TTLs for UI-side cache freshness. These values tune perceived speed
 * only; Business Service remains the source of truth for persisted data.
 */

export const WORKSPACE_CACHE_TTL_MS = 30_000;
export const SESSION_CACHE_TTL_MS = 60_000;
export const SESSION_SYNC_THROTTLE_MS = 60_000;
export const SESSION_HYDRATE_TIMEOUT_MS = 5_000;
export const KB_LIST_CACHE_TTL_MS = 60_000;
export const TOOL_CATALOG_CACHE_TTL_MS = 5 * 60_000;
export const CUSTOM_TOOL_CACHE_TTL_MS = 60_000;
export const CUSTOM_TOOL_DRAFT_CACHE_TTL_MS = 60_000;
