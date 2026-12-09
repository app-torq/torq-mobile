import type { ExpoConfig } from 'expo/config';

const config: ExpoConfig = {
  name: 'torq',
  slug: 'torq-mobile',
  scheme: 'torq',
  version: '1.6.2',
  orientation: 'portrait',
  icon: './assets/icon.png',
  userInterfaceStyle: 'dark',
  backgroundColor: '#09090b',
  android: {
    package: 'tech.torqapp.mobile',
    versionCode: 10,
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
      NSCameraUsageDescription: 'Scan printed torq vehicle QR codes to open vehicles directly.',
    },
  },
  plugins: [
    'expo-router',
    'expo-localization',
    'expo-secure-store',
    'expo-background-task',
    'expo-sharing',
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
    './plugins/withAndroidFdroidBuild',
  ],
  experiments: {
    typedRoutes: true,
  },
};

export default config;
