import type Ionicons from '@expo/vector-icons/Ionicons';
import type { ComponentProps } from 'react';

import type { components } from '@/api/schema';
import { canSeeArea, hasUserPermission } from '@/auth';

type User = components['schemas']['User'];
type IoniconName = ComponentProps<typeof Ionicons>['name'];

export type DrawerNavKey =
  | 'today'
  | 'vehicles'
  | 'repairs'
  | 'accessories'
  | 'library'
  | 'tools'
  | 'search'
  | 'scanQr'
  | 'settings';

export type DrawerQuickActionKey = 'logService' | 'newRepair';

export type DrawerTabRoute =
  | '/(tabs)'
  | '/(tabs)/vehicles'
  | '/(tabs)/repairs'
  | '/(tabs)/accessories'
  | '/(tabs)/settings';

export type DrawerPushRoute =
  | '/library'
  | '/tools'
  | '/search'
  | '/scan-qr'
  | '/service-logs/new'
  | '/repairs/new';

export type DrawerRoute = DrawerTabRoute | DrawerPushRoute;

export interface DrawerNavItem {
  key: DrawerNavKey;
  labelKey: string;
  icon: IoniconName;
  activeIcon: IoniconName;
  route: DrawerRoute;
  kind: 'tab' | 'push';
}

export interface DrawerQuickAction {
  key: DrawerQuickActionKey;
  labelKey: string;
  icon: IoniconName;
  route: DrawerPushRoute;
}

export interface DrawerVisibilityInput {
  user: User | null;
  apiVersion: number;
}

/**
 * Computes the visible primary navigation links for the slide-in drawer,
 * hiding any area the user's role cannot see (`x-torq-see`) or the connected
 * server does not support (`api_version`).
 */
export function getDrawerNavItems({
  user,
  apiVersion,
}: DrawerVisibilityInput): DrawerNavItem[] {
  const items: DrawerNavItem[] = [
    {
      key: 'today',
      labelKey: 'tabs.today',
      icon: 'today-outline',
      activeIcon: 'today',
      route: '/(tabs)',
      kind: 'tab',
    },
    {
      key: 'vehicles',
      labelKey: 'tabs.vehicles',
      icon: 'car-sport-outline',
      activeIcon: 'car-sport',
      route: '/(tabs)/vehicles',
      kind: 'tab',
    },
  ];

  if (canSeeArea(user, 'repairs.view')) {
    items.push({
      key: 'repairs',
      labelKey: 'tabs.repairs',
      icon: 'construct-outline',
      activeIcon: 'construct',
      route: '/(tabs)/repairs',
      kind: 'tab',
    });
  }

  if (apiVersion >= 29 && canSeeArea(user, 'accessories.view')) {
    items.push({
      key: 'accessories',
      labelKey: 'tabs.accessories',
      icon: 'extension-puzzle-outline',
      activeIcon: 'extension-puzzle',
      route: '/(tabs)/accessories',
      kind: 'tab',
    });
  }

  if (apiVersion >= 34 && canSeeArea(user, 'library.view')) {
    items.push({
      key: 'library',
      labelKey: 'drawer.library',
      icon: 'library-outline',
      activeIcon: 'library',
      route: '/library',
      kind: 'push',
    });
  }

  if (apiVersion >= 36 && canSeeArea(user, 'tools.view')) {
    items.push({
      key: 'tools',
      labelKey: 'drawer.tools',
      icon: 'hammer-outline',
      activeIcon: 'hammer',
      route: '/tools',
      kind: 'push',
    });
  }

  if (apiVersion >= 24) {
    items.push({
      key: 'search',
      labelKey: 'drawer.search',
      icon: 'search-outline',
      activeIcon: 'search',
      route: '/search',
      kind: 'push',
    });
  }

  items.push(
    {
      key: 'scanQr',
      labelKey: 'drawer.scanQr',
      icon: 'qr-code-outline',
      activeIcon: 'qr-code',
      route: '/scan-qr',
      kind: 'push',
    },
    {
      key: 'settings',
      labelKey: 'tabs.settings',
      icon: 'settings-outline',
      activeIcon: 'settings',
      route: '/(tabs)/settings',
      kind: 'tab',
    },
  );

  return items;
}

/**
 * Computes the visible quick actions for the slide-in drawer, respecting
 * both area visibility (`x-torq-see`) and write permissions (`x-torq-permission`).
 */
export function getDrawerQuickActions(user: User | null): DrawerQuickAction[] {
  const actions: DrawerQuickAction[] = [];

  if (
    canSeeArea(user, 'service_logs.view') &&
    hasUserPermission(user, 'service_logs.write')
  ) {
    actions.push({
      key: 'logService',
      labelKey: 'drawer.logService',
      icon: 'clipboard-outline',
      route: '/service-logs/new',
    });
  }

  if (
    canSeeArea(user, 'repairs.view') &&
    hasUserPermission(user, 'repairs.write')
  ) {
    actions.push({
      key: 'newRepair',
      labelKey: 'drawer.newRepair',
      icon: 'build-outline',
      route: '/repairs/new',
    });
  }

  return actions;
}

/**
 * Resolves the active navigation key from Expo Router's `useSegments()`.
 */
export function getActiveDrawerKey(segments: readonly string[]): DrawerNavKey | null {
  const [first, second] = segments;
  if (first === '(tabs)') {
    if (!second || second === 'index') return 'today';
    if (second === 'vehicles') return 'vehicles';
    if (second === 'repairs') return 'repairs';
    if (second === 'accessories') return 'accessories';
    if (second === 'settings') return 'settings';
    return null;
  }
  if (first === 'library') return 'library';
  if (first === 'tools') return 'tools';
  if (first === 'scan-qr') return 'scanQr';
  return null;
}
