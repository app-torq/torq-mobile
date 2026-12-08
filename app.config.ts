import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'torq',
  slug: 'torq-mobile',
  scheme: 'torq',
  version: '1.1.0',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#09090b',
  android: {
    package: 'tech.torqapp.mobile',
    versionCode: 3,
    adaptiveIcon: {
      foregroundImage: './assets/adaptive-icon.png',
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
    'expo-sharing',
    'expo-camera',
    'expo-asset',
    [
      'expo-splash-screen',
      {
        image: './assets/splash-icon.png',
        imageWidth: 200,
        backgroundColor: '#09090b',
      },
    ],
    './plugins/withAndroidNetworkSecurityConfig',
    './plugins/withAndroidProguardRules',
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
