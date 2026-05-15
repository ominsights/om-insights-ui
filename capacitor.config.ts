/**
 * Repo-side Capacitor readiness config.
 * This file is inert until @capacitor/cli is installed and native projects are generated.
 */
const config = {
  appId: 'com.ominsights.app',
  appName: 'OmInsights',
  webDir: 'dist/om-insights-ui/browser',
  bundledWebRuntime: false,
  server: {
    androidScheme: 'https',
  },
  ios: {
    contentInset: 'always',
  },
  android: {
    backgroundColor: '#1A2744',
  },
};

export default config;
