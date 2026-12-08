import Ionicons from '@expo/vector-icons/Ionicons';
import React, { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import {
  AccessibilityInfo,
  Animated,
  Modal,
  PanResponder,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';

import { colors, radius, spacing, touchTarget, typography } from '@/theme';

import type {
  DrawerNavItem,
  DrawerNavKey,
  DrawerQuickAction,
  DrawerRoute,
} from './drawerItems';

const MAX_DRAWER_WIDTH = 320;
const DRAWER_WIDTH_RATIO = 0.82;
const OPEN_DURATION_MS = 220;
const CLOSE_DURATION_MS = 180;
const SWIPE_CLOSE_THRESHOLD = 0.3;
const SWIPE_CLOSE_VELOCITY = -0.5;

export interface NavigationDrawerProps {
  visible: boolean;
  onClose: () => void;
  activeKey: DrawerNavKey | null;
  navItems: readonly DrawerNavItem[];
  quickActions: readonly DrawerQuickAction[];
  onNavigate: (route: DrawerRoute, kind: 'tab' | 'push') => void;
  isOffline?: boolean;
  userName?: string | null;
  serverHost?: string | null;
  reduceMotion?: boolean;
}

export function NavigationDrawer({
  visible,
  onClose,
  activeKey,
  navItems,
  quickActions,
  onNavigate,
  isOffline = false,
  userName,
  serverHost,
  reduceMotion: reduceMotionProp,
}: NavigationDrawerProps) {
  const { t } = useTranslation();
  const insets = useSafeAreaInsets();
  const { width: screenWidth } = useWindowDimensions();
  const drawerWidth = Math.min(Math.round(screenWidth * DRAWER_WIDTH_RATIO), MAX_DRAWER_WIDTH);

  const [mounted, setMounted] = useState(visible);
  if (visible && !mounted) {
    setMounted(true);
  }

  const [systemReduceMotion, setSystemReduceMotion] = useState(false);
  const reduceMotion = reduceMotionProp ?? systemReduceMotion;

  // Progress ranges from 0 (closed) to 1 (open)
  const [progress] = useState(() => new Animated.Value(visible ? 1 : 0));

  useEffect(() => {
    if (reduceMotionProp !== undefined) return;
    let active = true;
    AccessibilityInfo.isReduceMotionEnabled()
      .then((enabled) => {
        if (active) setSystemReduceMotion(enabled);
      })
      .catch(() => {
        // Ignore platform query failures
      });
    const sub = AccessibilityInfo.addEventListener('reduceMotionChanged', setSystemReduceMotion);
    return () => {
      active = false;
      sub.remove();
    };
  }, [reduceMotionProp]);

  useEffect(() => {
    if (visible) {
      if (reduceMotion) {
        progress.setValue(1);
      } else {
        Animated.timing(progress, {
          toValue: 1,
          duration: OPEN_DURATION_MS,
          useNativeDriver: true,
        }).start();
      }
      return;
    }

    if (!mounted) return;

    Animated.timing(progress, {
      toValue: 0,
      duration: reduceMotion ? 0 : CLOSE_DURATION_MS,
      useNativeDriver: true,
    }).start(({ finished }) => {
      if (finished) setMounted(false);
    });
  }, [visible, mounted, reduceMotion, progress]);

  const panResponder = useMemo(
    () =>
      PanResponder.create({
        onStartShouldSetPanResponder: () => false,
        onMoveShouldSetPanResponder: (_, gesture) =>
          gesture.dx < -10 && Math.abs(gesture.dx) > Math.abs(gesture.dy) * 1.2,
        onPanResponderMove: (_, gesture) => {
          if (gesture.dx >= 0) {
            progress.setValue(1);
            return;
          }
          const next = Math.max(0, Math.min(1, 1 + gesture.dx / drawerWidth));
          progress.setValue(next);
        },
        onPanResponderRelease: (_, gesture) => {
          const shouldClose =
            gesture.dx < -drawerWidth * SWIPE_CLOSE_THRESHOLD ||
            gesture.vx < SWIPE_CLOSE_VELOCITY;
          if (shouldClose) {
            onClose();
          } else {
            Animated.timing(progress, {
              toValue: 1,
              duration: reduceMotion ? 0 : 140,
              useNativeDriver: true,
            }).start();
          }
        },
        onPanResponderTerminate: () => {
          Animated.timing(progress, {
            toValue: 1,
            duration: reduceMotion ? 0 : 140,
            useNativeDriver: true,
          }).start();
        },
      }),
    [drawerWidth, onClose, progress, reduceMotion],
  );

  const translateX = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [-drawerWidth, 0],
  });

  const backdropOpacity = progress.interpolate({
    inputRange: [0, 1],
    outputRange: [0, 0.6],
  });

  const handleSelectNav = (item: DrawerNavItem) => {
    onClose();
    onNavigate(item.route, item.kind);
  };

  const handleSelectAction = (action: DrawerQuickAction) => {
    if (isOffline) return;
    onClose();
    onNavigate(action.route, 'push');
  };

  return (
    <Modal
      visible={mounted}
      transparent
      animationType="none"
      statusBarTranslucent
      onRequestClose={onClose}
      testID="navigation-drawer-modal-root"
    >
      <View style={styles.root} accessibilityViewIsModal testID="navigation-drawer-modal">
        <Animated.View style={[styles.backdrop, { opacity: backdropOpacity }]}>
          <Pressable
            style={StyleSheet.absoluteFill}
            onPress={onClose}
            accessibilityRole="button"
            accessibilityLabel={t('drawer.close')}
            testID="drawer-backdrop"
          />
        </Animated.View>

        <Animated.View
          {...panResponder.panHandlers}
          style={[
            styles.panel,
            {
              width: drawerWidth,
              paddingTop: Math.max(insets.top, spacing.md),
              paddingBottom: Math.max(insets.bottom, spacing.lg),
              transform: [{ translateX }],
            },
          ]}
          testID="navigation-drawer-panel"
        >
          <View style={styles.header}>
            <View style={styles.brandBlock}>
              <Text style={styles.brandTitle}>{t('appName')}</Text>
              {userName || serverHost ? (
                <Text style={styles.brandSubtitle} numberOfLines={1}>
                  {[userName, serverHost].filter(Boolean).join(' · ')}
                </Text>
              ) : null}
            </View>
            <Pressable
              onPress={onClose}
              accessibilityRole="button"
              accessibilityLabel={t('drawer.close')}
              style={({ pressed }) => [
                styles.closeButton,
                pressed && styles.closeButtonPressed,
              ]}
              testID="drawer-close-button"
            >
              <Ionicons name="close" size={24} color={colors.text} />
            </Pressable>
          </View>

          <ScrollView
            style={styles.scroll}
            contentContainerStyle={styles.scrollContent}
            bounces={false}
          >
            <Text style={styles.sectionLabel}>{t('drawer.navigationSection')}</Text>
            <View style={styles.group}>
              {navItems.map((item) => {
                const selected = activeKey === item.key;
                return (
                  <Pressable
                    key={item.key}
                    onPress={() => handleSelectNav(item)}
                    accessibilityRole="button"
                    accessibilityState={{ selected }}
                    style={({ pressed }) => [
                      styles.row,
                      selected && styles.rowActive,
                      pressed && styles.rowPressed,
                    ]}
                    testID={`drawer-nav-${item.key}`}
                  >
                    <Ionicons
                      name={selected ? item.activeIcon : item.icon}
                      size={22}
                      color={selected ? colors.accent : colors.textSecondary}
                    />
                    <Text
                      style={[styles.rowLabel, selected && styles.rowLabelActive]}
                      numberOfLines={1}
                    >
                      {t(item.labelKey)}
                    </Text>
                  </Pressable>
                );
              })}
            </View>

            {quickActions.length > 0 ? (
              <View style={styles.sectionDivider} testID="drawer-quick-actions-section">
                <Text style={styles.sectionLabel}>{t('drawer.quickActionsSection')}</Text>
                <View style={styles.group}>
                  {quickActions.map((action) => (
                    <Pressable
                      key={action.key}
                      disabled={isOffline}
                      onPress={() => handleSelectAction(action)}
                      accessibilityRole="button"
                      accessibilityState={{ disabled: isOffline }}
                      style={({ pressed }) => [
                        styles.row,
                        pressed && !isOffline && styles.rowPressed,
                        isOffline && styles.rowDisabled,
                      ]}
                      testID={`drawer-action-${action.key}`}
                    >
                      <Ionicons
                        name={action.icon}
                        size={22}
                        color={isOffline ? colors.textMuted : colors.accent}
                      />
                      <Text
                        style={[
                          styles.rowLabel,
                          isOffline && styles.rowLabelDisabled,
                        ]}
                        numberOfLines={1}
                      >
                        {t(action.labelKey)}
                      </Text>
                    </Pressable>
                  ))}
                </View>
              </View>
            ) : null}
          </ScrollView>
        </Animated.View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  backdrop: {
    position: 'absolute',
    top: 0,
    right: 0,
    bottom: 0,
    left: 0,
    backgroundColor: '#000000',
  },
  panel: {
    height: '100%',
    backgroundColor: colors.surface,
    borderRightWidth: 1,
    borderRightColor: colors.borderSubtle,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingLeft: spacing.lg,
    paddingRight: spacing.sm,
    paddingBottom: spacing.md,
    borderBottomWidth: 1,
    borderBottomColor: colors.borderSubtle,
    gap: spacing.sm,
  },
  brandBlock: {
    flex: 1,
    gap: 2,
  },
  brandTitle: {
    ...typography.title,
    color: colors.accent,
  },
  brandSubtitle: {
    ...typography.caption,
    color: colors.textSecondary,
  },
  closeButton: {
    minWidth: touchTarget.min,
    minHeight: touchTarget.min,
    alignItems: 'center',
    justifyContent: 'center',
    borderRadius: radius.md,
  },
  closeButtonPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  scroll: {
    flex: 1,
  },
  scrollContent: {
    paddingHorizontal: spacing.md,
    paddingTop: spacing.md,
    paddingBottom: spacing.xl,
  },
  sectionLabel: {
    ...typography.caption,
    color: colors.textMuted,
    textTransform: 'uppercase',
    letterSpacing: 0.6,
    paddingHorizontal: spacing.sm,
    marginBottom: spacing.xs,
  },
  group: {
    gap: spacing.xs,
  },
  sectionDivider: {
    marginTop: spacing.lg,
    paddingTop: spacing.lg,
    borderTopWidth: 1,
    borderTopColor: colors.borderSubtle,
  },
  row: {
    minHeight: touchTarget.min,
    flexDirection: 'row',
    alignItems: 'center',
    gap: spacing.md,
    paddingHorizontal: spacing.md,
    borderRadius: radius.md,
  },
  rowActive: {
    backgroundColor: colors.surfaceElevated,
  },
  rowPressed: {
    backgroundColor: colors.surfaceElevated,
  },
  rowDisabled: {
    opacity: 0.45,
  },
  rowLabel: {
    ...typography.bodyStrong,
    color: colors.text,
    flex: 1,
  },
  rowLabelActive: {
    color: colors.accent,
  },
  rowLabelDisabled: {
    color: colors.textMuted,
  },
});
