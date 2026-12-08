import Ionicons from '@expo/vector-icons/Ionicons';
import { useRouter, useSegments } from 'expo-router';
import React, { createContext, useCallback, useContext, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { PanResponder, Pressable, StyleSheet, View } from 'react-native';

import { useOffline } from '@/api/OfflineContext';
import { useAuth } from '@/auth';
import { colors, spacing, touchTarget } from '@/theme';

import {
  type DrawerRoute,
  getActiveDrawerKey,
  getDrawerNavItems,
  getDrawerQuickActions,
} from './drawerItems';
import { NavigationDrawer } from './NavigationDrawer';

const EDGE_SWIPE_HIT_WIDTH = 28;
const EDGE_SWIPE_MIN_DX = 14;

export interface NavigationDrawerContextValue {
  isOpen: boolean;
  open: () => void;
  close: () => void;
  toggle: () => void;
}

const NavigationDrawerContext = createContext<NavigationDrawerContextValue | null>(null);

function extractHost(url: string | null): string | null {
  if (!url) return null;
  try {
    return new URL(url).host;
  } catch {
    return url;
  }
}

export function NavigationDrawerProvider({ children }: { children: React.ReactNode }) {
  const { user, instance, serverInfo, serverUrl } = useAuth();
  const { isOffline } = useOffline();
  const segments = useSegments();
  const router = useRouter();

  const [isOpen, setIsOpen] = useState(false);

  const open = useCallback(() => setIsOpen(true), []);
  const close = useCallback(() => setIsOpen(false), []);
  const toggle = useCallback(() => setIsOpen((prev) => !prev), []);

  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  const navItems = useMemo(
    () => getDrawerNavItems({ user, apiVersion }),
    [user, apiVersion],
  );
  const quickActions = useMemo(() => getDrawerQuickActions(user), [user]);
  const activeKey = useMemo(() => getActiveDrawerKey(segments), [segments]);
  const serverHost = useMemo(() => extractHost(serverUrl), [serverUrl]);

  const handleNavigate = useCallback(
    (route: DrawerRoute, kind: 'tab' | 'push') => {
      if (kind === 'tab') {
        router.navigate(route);
      } else {
        router.push(route);
      }
    },
    [router],
  );

  // Capture a rightward swipe starting within EDGE_SWIPE_HIT_WIDTH of the left edge
  // without blocking taps or vertical scrolls anywhere on the screen.
  const edgeSwipeResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onStartShouldSetPanResponderCapture: () => false,
        onMoveShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponderCapture: (_, gesture) =>
          !isOpen &&
          gesture.x0 <= EDGE_SWIPE_HIT_WIDTH &&
          gesture.dx > EDGE_SWIPE_MIN_DX &&
          Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.5,
        onPanResponderGrant: () => {
          setIsOpen(true);
        },
      }),
    [isOpen],
  );

  const value = useMemo<NavigationDrawerContextValue>(
    () => ({ isOpen, open, close, toggle }),
    [isOpen, open, close, toggle],
  );

  return (
    <NavigationDrawerContext.Provider value={value}>
      <View style={styles.container} {...edgeSwipeResponder.panHandlers}>
        {children}
      </View>
      <NavigationDrawer
        visible={isOpen}
        onClose={close}
        activeKey={activeKey}
        navItems={navItems}
        quickActions={quickActions}
        onNavigate={handleNavigate}
        isOffline={isOffline}
        userName={user?.display_name || user?.username || null}
        serverHost={serverHost}
      />
    </NavigationDrawerContext.Provider>
  );
}

export function useNavigationDrawer(): NavigationDrawerContextValue {
  const ctx = useContext(NavigationDrawerContext);
  if (!ctx) {
    throw new Error('useNavigationDrawer must be used inside NavigationDrawerProvider');
  }
  return ctx;
}

export function DrawerMenuButton() {
  const { open } = useNavigationDrawer();
  const { t } = useTranslation();

  return (
    <Pressable
      onPress={open}
      accessibilityRole="button"
      accessibilityLabel={t('drawer.open')}
      style={styles.headerBtn}
      testID="header-menu-button"
    >
      <Ionicons name="menu" size={24} color={colors.text} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
  },
  headerBtn: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    marginLeft: spacing.xs,
  },
});
