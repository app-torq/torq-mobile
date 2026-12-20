import type { components } from '@/api/schema';

import {
  getActiveDrawerKey,
  getDrawerNavItems,
  getDrawerQuickActions,
} from './drawerItems';

type User = components['schemas']['User'];

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    username: 'alex',
    display_name: 'Alex',
    role: 'user',
    role_builtin_key: 'member',
    permissions: [],
    locale: 'en',
    date_format: 'YYYY-MM-DD',
    number_format: 'point',
    currency_code: 'EUR',
    currency_symbol: '€',
    distance_unit: 'km',
    volume_unit: 'l',
    torque_unit: 'nm',
    pressure_unit: 'bar',
    displacement_unit: 'cc',
    power_unit: 'kw',
    length_unit: 'mm',
    created_at: '2026-01-01T00:00:00Z',
    updated_at: '2026-01-01T00:00:00Z',
    ...overrides,
  } as User;
}

describe('getDrawerNavItems', () => {
  it('shows all 9 links for an admin on API v36+', () => {
    const admin = makeUser({ role: 'admin', role_builtin_key: 'admin' });
    const keys = getDrawerNavItems({ user: admin, apiVersion: 36 }).map((i) => i.key);
    expect(keys).toEqual([
      'today',
      'vehicles',
      'repairs',
      'accessories',
      'library',
      'tools',
      'search',
      'scanQr',
      'settings',
    ]);
  });

  it('hides tools when server api_version is below 36', () => {
    const admin = makeUser({ role: 'admin', role_builtin_key: 'admin' });
    const keys = getDrawerNavItems({ user: admin, apiVersion: 35 }).map((i) => i.key);
    expect(keys).toEqual([
      'today',
      'vehicles',
      'repairs',
      'accessories',
      'library',
      'search',
      'scanQr',
      'settings',
    ]);
  });

  it('hides tools when user lacks tools.view permission', () => {
    const user = makeUser({ permissions: ['library.view'] });
    const keys = getDrawerNavItems({ user, apiVersion: 36 }).map((i) => i.key);
    expect(keys).toEqual(['today', 'vehicles', 'library', 'search', 'scanQr', 'settings']);
  });

  it('shows tools when user has tools.view on API v36+', () => {
    const user = makeUser({ permissions: ['tools.view'] });
    const keys = getDrawerNavItems({ user, apiVersion: 36 }).map((i) => i.key);
    expect(keys).toEqual(['today', 'vehicles', 'tools', 'search', 'scanQr', 'settings']);
  });

  it('shows all 8 links for an admin on API v34+', () => {
    const admin = makeUser({ role: 'admin', role_builtin_key: 'admin' });
    const keys = getDrawerNavItems({ user: admin, apiVersion: 34 }).map((i) => i.key);
    expect(keys).toEqual([
      'today',
      'vehicles',
      'repairs',
      'accessories',
      'library',
      'search',
      'scanQr',
      'settings',
    ]);
  });

  it('hides library when server api_version is below 34', () => {
    const admin = makeUser({ role: 'admin', role_builtin_key: 'admin' });
    const keys = getDrawerNavItems({ user: admin, apiVersion: 33 }).map((i) => i.key);
    expect(keys).toEqual([
      'today',
      'vehicles',
      'repairs',
      'accessories',
      'search',
      'scanQr',
      'settings',
    ]);
  });

  it('hides library when user lacks library.view permission', () => {
    const user = makeUser({ permissions: ['accessories.view'] });
    const keys = getDrawerNavItems({ user, apiVersion: 34 }).map((i) => i.key);
    expect(keys).toEqual(['today', 'vehicles', 'accessories', 'search', 'scanQr', 'settings']);
  });

  it('shows library when user has library.view on API v34+', () => {
    const user = makeUser({ permissions: ['library.view'] });
    const keys = getDrawerNavItems({ user, apiVersion: 34 }).map((i) => i.key);
    expect(keys).toEqual(['today', 'vehicles', 'library', 'search', 'scanQr', 'settings']);
  });

  it('shows all 7 links for an admin on API v29+', () => {
    const admin = makeUser({ role: 'admin', role_builtin_key: 'admin' });
    const keys = getDrawerNavItems({ user: admin, apiVersion: 29 }).map((i) => i.key);
    expect(keys).toEqual(['today', 'vehicles', 'repairs', 'accessories', 'search', 'scanQr', 'settings']);
  });

  it('hides accessories when server api_version is below 29', () => {
    const admin = makeUser({ role: 'admin', role_builtin_key: 'admin' });
    const keys = getDrawerNavItems({ user: admin, apiVersion: 28 }).map((i) => i.key);
    expect(keys).toEqual(['today', 'vehicles', 'repairs', 'search', 'scanQr', 'settings']);
  });

  it('hides search when server api_version is below 24', () => {
    const admin = makeUser({ role: 'admin', role_builtin_key: 'admin' });
    const keys = getDrawerNavItems({ user: admin, apiVersion: 23 }).map((i) => i.key);
    expect(keys).toEqual(['today', 'vehicles', 'repairs', 'scanQr', 'settings']);
  });

  it('hides repairs and accessories when user lacks x-torq-see permissions', () => {
    const viewer = makeUser({ permissions: ['service_logs.view'] });
    const keys = getDrawerNavItems({ user: viewer, apiVersion: 29 }).map((i) => i.key);
    expect(keys).toEqual(['today', 'vehicles', 'search', 'scanQr', 'settings']);
  });

  it('shows only permitted areas on API v29+', () => {
    const user = makeUser({ permissions: ['accessories.view'] });
    const keys = getDrawerNavItems({ user, apiVersion: 29 }).map((i) => i.key);
    expect(keys).toEqual(['today', 'vehicles', 'accessories', 'search', 'scanQr', 'settings']);
  });

  it('shows repairs on legacy servers where user.permissions is absent', () => {
    const legacyUser = makeUser({ permissions: undefined });
    const keys = getDrawerNavItems({ user: legacyUser, apiVersion: 11 }).map((i) => i.key);
    expect(keys).toEqual(['today', 'vehicles', 'repairs', 'scanQr', 'settings']);
  });
});

describe('getDrawerQuickActions', () => {
  it('returns both quick actions for an admin', () => {
    const admin = makeUser({ role: 'admin', role_builtin_key: 'admin' });
    const keys = getDrawerQuickActions(admin).map((a) => a.key);
    expect(keys).toEqual(['logService', 'newRepair']);
  });

  it('returns no quick actions for a read-only viewer', () => {
    const viewer = makeUser({
      permissions: ['service_logs.view', 'repairs.view', 'accessories.view'],
    });
    expect(getDrawerQuickActions(viewer)).toEqual([]);
  });

  it('returns only logService when user only has service log write permission', () => {
    const user = makeUser({
      permissions: ['service_logs.view', 'service_logs.write'],
    });
    expect(getDrawerQuickActions(user).map((a) => a.key)).toEqual(['logService']);
  });

  it('returns only newRepair when user only has repair write permission', () => {
    const user = makeUser({
      permissions: ['repairs.view', 'repairs.write'],
    });
    expect(getDrawerQuickActions(user).map((a) => a.key)).toEqual(['newRepair']);
  });

  it('hides quick actions when the area cannot be seen', () => {
    const user = makeUser({
      permissions: ['service_logs.write', 'repairs.write'],
    });
    expect(getDrawerQuickActions(user)).toEqual([]);
  });
});

describe('getActiveDrawerKey', () => {
  it('maps tab segments and scan-qr to drawer keys', () => {
    expect(getActiveDrawerKey(['(tabs)'])).toBe('today');
    expect(getActiveDrawerKey(['(tabs)', 'index'])).toBe('today');
    expect(getActiveDrawerKey(['(tabs)', 'vehicles'])).toBe('vehicles');
    expect(getActiveDrawerKey(['(tabs)', 'repairs'])).toBe('repairs');
    expect(getActiveDrawerKey(['(tabs)', 'accessories'])).toBe('accessories');
    expect(getActiveDrawerKey(['(tabs)', 'settings'])).toBe('settings');
    expect(getActiveDrawerKey(['library'])).toBe('library');
    expect(getActiveDrawerKey(['tools'])).toBe('tools');
    expect(getActiveDrawerKey(['scan-qr'])).toBe('scanQr');
    expect(getActiveDrawerKey(['vehicles', '[id]'])).toBeNull();
  });
});
