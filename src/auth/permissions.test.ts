import type { components } from '@/api/schema';

import { canSeeArea, hasUserPermission } from './permissions';

type User = components['schemas']['User'];

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    username: 'alex',
    display_name: 'Alex',
    role: 'member',
    role_id: 2,
    role_name: 'Member',
    role_builtin_key: 'member',
    disabled: false,
    locale: 'en',
    date_format: 'YYYY-MM-DD',
    time_format: '24h',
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
    fuel_economy_unit: 'l_per_100km',
    priority_display: 'both',
    card_tag_limit: 3,
    mfa_enabled: false,
    mfa_required: false,
    email: '',
    ...overrides,
  };
}

describe('permissions', () => {
  it('returns false when user is null', () => {
    expect(canSeeArea(null, 'repairs.view')).toBe(false);
    expect(hasUserPermission(null, 'repairs.write')).toBe(false);
  });

  it('grants everything to admins', () => {
    const admin = makeUser({ role: 'admin', role_builtin_key: 'admin', permissions: [] });
    expect(canSeeArea(admin, 'repairs.view')).toBe(true);
    expect(hasUserPermission(admin, 'service_logs.write', { permissions: [] })).toBe(true);
  });

  it('defaults to allowed on servers older than API level 12 (permissions omitted)', () => {
    const legacyMember = makeUser({ permissions: undefined });
    expect(canSeeArea(legacyMember, 'service_logs.view')).toBe(true);
    expect(hasUserPermission(legacyMember, 'service_logs.write')).toBe(true);
  });

  it('checks user.permissions for x-torq-see areas', () => {
    const viewer = makeUser({
      role_builtin_key: 'viewer',
      permissions: ['service_logs.view', 'reminders.view', 'accessories.view'],
    });
    expect(canSeeArea(viewer, 'service_logs.view')).toBe(true);
    expect(canSeeArea(viewer, 'reminders.view')).toBe(true);
    expect(canSeeArea(viewer, 'accessories.view')).toBe(true);
    expect(canSeeArea(viewer, 'repairs.view')).toBe(false);
    expect(canSeeArea(viewer, 'attachments.view')).toBe(false);
    expect(canSeeArea(viewer, 'costs.view')).toBe(false);
    expect(canSeeArea(viewer, 'notes.view')).toBe(false);
  });

  it('respects per-vehicle permissions when vehicle is provided', () => {
    const member = makeUser({
      permissions: ['service_logs.write', 'vehicles.edit'],
    });
    expect(hasUserPermission(member, 'service_logs.write')).toBe(true);
    expect(hasUserPermission(member, 'service_logs.write', { permissions: [] })).toBe(false);
    expect(
      hasUserPermission(member, 'service_logs.write', { permissions: ['service_logs.write'] }),
    ).toBe(true);
  });
});
