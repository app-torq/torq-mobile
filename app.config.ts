import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'torq',
  slug: 'torq-mobile',
  scheme: 'torq',
  version: '0.1.0',
  orientation: 'portrait',
  userInterfaceStyle: 'dark',
  backgroundColor: '#09090b',
  android: {
    package: 'tech.torqapp.mobile',
    adaptiveIcon: {
      backgroundColor: '#09090b',
    },
  },
  ios: {
    bundleIdentifier: 'tech.torqapp.mobile',
    supportsTablet: true,
    infoPlist: {
      NSAppTransportSecurity: {
        NSAllowsLocalNetworking: true,
      },
    },
  },
  plugins: [
    'expo-router',
    'expo-localization',
    'expo-secure-store',
    'expo-notifications',
    'expo-background-task',
    './plugins/withAndroidNetworkSecurityConfig',
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
