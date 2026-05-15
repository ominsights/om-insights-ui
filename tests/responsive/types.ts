export type ResponsiveMode = 'mock' | 'live' | 'deployed';
export type ScreenshotSet = 'baseline' | 'current';
export type RouteState = 'default' | 'empty' | 'error' | 'dense';
export type AuthContextKey = 'guest' | 'owner-with-business' | 'owner-without-business' | 'admin';

export interface ResponsiveViewport {
  name: string;
  width: number;
  height: number;
  hasTouch?: boolean;
  isMobile?: boolean;
  userAgent?: string;
}

export interface ResponsiveRouteCase {
  slug: string;
  path: string;
  shell: 'public' | 'auth' | 'owner' | 'workspace' | 'admin';
  authContext: AuthContextKey;
  states: RouteState[];
  touchTargetSelectors?: string[];
}

export interface AuthContextDefinition {
  key: AuthContextKey;
  label: string;
  storageStatePath: string;
  requiredEnv?: string[];
}

