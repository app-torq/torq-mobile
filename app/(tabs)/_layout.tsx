import Ionicons from '@expo/vector-icons/Ionicons';
import { Tabs, useRouter } from 'expo-router';
import React from 'react';
import { useTranslation } from 'react-i18next';
import { Pressable, StyleSheet } from 'react-native';

import { canSeeArea, useAuth } from '@/auth';
import { colors, spacing, touchTarget } from '@/theme';

function ScanQrHeaderButton() {
  const router = useRouter();
  const { t } = useTranslation();

  return (
    <Pressable
      onPress={() => router.push('/scan-qr')}
      accessibilityRole="button"
      accessibilityLabel={t('qr.scanButton')}
      style={styles.headerBtn}
      testID="header-scan-qr-button"
    >
      <Ionicons name="qr-code-outline" size={24} color={colors.text} />
    </Pressable>
  );
}

export default function TabsLayout() {
  const { t } = useTranslation();
  const { user, instance, serverInfo } = useAuth();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const showAccessoriesTab = apiVersion >= 29 && canSeeArea(user, 'accessories.view');

  return (
    <Tabs
      screenOptions={{
        headerStyle: { backgroundColor: colors.bg },
        headerTintColor: colors.text,
        headerShadowVisible: false,
        tabBarStyle: {
          backgroundColor: colors.surface,
          borderTopColor: colors.borderSubtle,
        },
        tabBarActiveTintColor: colors.accent,
        tabBarInactiveTintColor: colors.textSecondary,
      }}
    >
      <Tabs.Screen
        name="index"
        options={{
          title: t('tabs.today'),
          headerRight: () => <ScanQrHeaderButton />,
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? 'today' : 'today-outline'}
              size={size}
              color={focused ? colors.accent : colors.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="vehicles"
        options={{
          title: t('tabs.vehicles'),
          headerRight: () => <ScanQrHeaderButton />,
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? 'car-sport' : 'car-sport-outline'}
              size={size}
              color={focused ? colors.accent : colors.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="repairs"
        options={{
          title: t('tabs.repairs'),
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? 'construct' : 'construct-outline'}
              size={size}
              color={focused ? colors.accent : colors.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="accessories"
        options={{
          title: t('tabs.accessories'),
          href: showAccessoriesTab ? undefined : null,
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? 'extension-puzzle' : 'extension-puzzle-outline'}
              size={size}
              color={focused ? colors.accent : colors.textSecondary}
            />
          ),
        }}
      />
      <Tabs.Screen
        name="settings"
        options={{
          title: t('tabs.settings'),
          tabBarIcon: ({ size, focused }) => (
            <Ionicons
              name={focused ? 'settings' : 'settings-outline'}
              size={size}
              color={focused ? colors.accent : colors.textSecondary}
            />
          ),
        }}
      />
    </Tabs>
  );
}

const styles = StyleSheet.create({
  headerBtn: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    marginRight: spacing.xs,
  },
});
