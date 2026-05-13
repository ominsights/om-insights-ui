import type { ResponsiveViewport } from './types';

const MOBILE_USER_AGENT =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1';
const ANDROID_USER_AGENT =
  'Mozilla/5.0 (Linux; Android 13; SM-G998B) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Mobile Safari/537.36';

export const RESPONSIVE_VIEWPORTS: ResponsiveViewport[] = [
  { name: '320', width: 320, height: 568, hasTouch: true, isMobile: true, userAgent: MOBILE_USER_AGENT },
  { name: 'iphone-se', width: 375, height: 812, hasTouch: true, isMobile: true, userAgent: MOBILE_USER_AGENT },
  { name: '375', width: 375, height: 812, hasTouch: true, isMobile: true, userAgent: MOBILE_USER_AGENT },
  { name: 'iphone-regular', width: 390, height: 844, hasTouch: true, isMobile: true, userAgent: MOBILE_USER_AGENT },
  { name: '390', width: 390, height: 844, hasTouch: true, isMobile: true, userAgent: MOBILE_USER_AGENT },
  { name: 'android-large', width: 412, height: 915, hasTouch: true, isMobile: true, userAgent: ANDROID_USER_AGENT },
  { name: 'iphone-large', width: 430, height: 932, hasTouch: true, isMobile: true, userAgent: MOBILE_USER_AGENT },
  { name: '430', width: 430, height: 932, hasTouch: true, isMobile: true, userAgent: MOBILE_USER_AGENT },
  { name: 'tablet-portrait', width: 768, height: 1024, hasTouch: true, isMobile: false },
  { name: 'tablet-landscape', width: 1024, height: 768, hasTouch: true, isMobile: false },
  { name: 'laptop', width: 1280, height: 800 },
  { name: 'desktop', width: 1440, height: 900 },
];
