import '@/i18n';

import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';
import { SafeAreaProvider } from 'react-native-safe-area-context';

import type { DrawerNavItem, DrawerQuickAction } from './drawerItems';
import { NavigationDrawer, type NavigationDrawerProps } from './NavigationDrawer';

const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 44, left: 0, right: 0, bottom: 34 },
};

const ALL_NAV_ITEMS: DrawerNavItem[] = [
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
  {
    key: 'repairs',
    labelKey: 'tabs.repairs',
    icon: 'construct-outline',
    activeIcon: 'construct',
    route: '/(tabs)/repairs',
    kind: 'tab',
  },
  {
    key: 'accessories',
    labelKey: 'tabs.accessories',
    icon: 'extension-puzzle-outline',
    activeIcon: 'extension-puzzle',
    route: '/(tabs)/accessories',
    kind: 'tab',
  },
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
];

const ALL_QUICK_ACTIONS: DrawerQuickAction[] = [
  {
    key: 'logService',
    labelKey: 'drawer.logService',
    icon: 'clipboard-outline',
    route: '/service-logs/new',
  },
  {
    key: 'newRepair',
    labelKey: 'drawer.newRepair',
    icon: 'build-outline',
    route: '/repairs/new',
  },
];

async function renderDrawer(overrides: Partial<NavigationDrawerProps> = {}) {
  const props: NavigationDrawerProps = {
    visible: true,
    onClose: jest.fn(),
    activeKey: 'today',
    navItems: ALL_NAV_ITEMS,
    quickActions: ALL_QUICK_ACTIONS,
    onNavigate: jest.fn(),
    isOffline: false,
    userName: 'Alex',
    serverHost: 'garage.local',
    reduceMotion: true,
    ...overrides,
  };

  const rendered = await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <NavigationDrawer {...props} />
    </SafeAreaProvider>,
  );

  return { props, ...rendered };
}

describe('NavigationDrawer', () => {
  it('renders navigation links, quick actions, and active selection state', async () => {
    const { getByTestId, getByText } = await renderDrawer({ activeKey: 'vehicles' });

    expect(getByTestId('navigation-drawer-modal').props.accessibilityViewIsModal).toBe(true);
    expect(getByText('Alex · garage.local')).toBeTruthy();

    expect(getByTestId('drawer-nav-today').props.accessibilityState).toEqual({ selected: false });
    expect(getByTestId('drawer-nav-vehicles').props.accessibilityState).toEqual({ selected: true });
    expect(getByTestId('drawer-nav-repairs')).toBeTruthy();
    expect(getByTestId('drawer-nav-accessories')).toBeTruthy();
    expect(getByTestId('drawer-nav-scanQr')).toBeTruthy();
    expect(getByTestId('drawer-nav-settings')).toBeTruthy();
    expect(getByTestId('drawer-quick-actions-section')).toBeTruthy();
    expect(getByTestId('drawer-action-logService')).toBeTruthy();
    expect(getByTestId('drawer-action-newRepair')).toBeTruthy();
  });

  it('closes and navigates when tapping a nav item or quick action', async () => {
    const { props, getByTestId } = await renderDrawer();

    await fireEvent.press(getByTestId('drawer-nav-accessories'));
    expect(props.onClose).toHaveBeenCalledTimes(1);
    expect(props.onNavigate).toHaveBeenCalledWith('/(tabs)/accessories', 'tab');

    await fireEvent.press(getByTestId('drawer-nav-scanQr'));
    expect(props.onNavigate).toHaveBeenCalledWith('/scan-qr', 'push');

    await fireEvent.press(getByTestId('drawer-action-logService'));
    expect(props.onNavigate).toHaveBeenCalledWith('/service-logs/new', 'push');

    await fireEvent.press(getByTestId('drawer-action-newRepair'));
    expect(props.onNavigate).toHaveBeenCalledWith('/repairs/new', 'push');
  });

  it('hides the quick actions section when quickActions is empty', async () => {
    const { queryByTestId } = await renderDrawer({ quickActions: [] });
    expect(queryByTestId('drawer-quick-actions-section')).toBeNull();
  });

  it('disables quick actions while offline', async () => {
    const { props, getByTestId } = await renderDrawer({ isOffline: true });
    const logServiceBtn = getByTestId('drawer-action-logService');
    expect(logServiceBtn.props.accessibilityState).toEqual({ disabled: true });

    await fireEvent.press(logServiceBtn);
    expect(props.onNavigate).not.toHaveBeenCalled();
  });

  it('dismisses via close button, backdrop press, and Android back button (onRequestClose)', async () => {
    const { props, getByTestId } = await renderDrawer();

    await fireEvent.press(getByTestId('drawer-close-button'));
    expect(props.onClose).toHaveBeenCalledTimes(1);

    await fireEvent.press(getByTestId('drawer-backdrop'));
    expect(props.onClose).toHaveBeenCalledTimes(2);

    await fireEvent(getByTestId('navigation-drawer-modal-root'), 'requestClose');
    expect(props.onClose).toHaveBeenCalledTimes(3);
  });
});
