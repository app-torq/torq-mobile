import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';

import { searchHitRoute, searchKindIcon, searchKindLabel, visibleSearchKinds } from './helpers';

type User = components['schemas']['User'];

const t = ((key: string) => key) as unknown as TFunction;

function makeUser(overrides: Partial<User> = {}): User {
  return {
    id: 1,
    username: 'alex',
    display_name: 'Alex',
    role: 'user',
    permissions: [],
    ...overrides,
  } as User;
}

describe('search helpers', () => {
  it('filters visible search kinds by user permissions and apiVersion', () => {
    const admin = makeUser({ role: 'admin' });
    expect(visibleSearchKinds(admin, 33)).toEqual([
      'vehicle',
      'service',
      'project',
      'accessory',
      'spec',
    ]);
    expect(visibleSearchKinds(admin, 34)).toEqual([
      'vehicle',
      'service',
      'project',
      'accessory',
      'spec',
      'library',
    ]);

    const limited = makeUser({ permissions: ['service_logs.view', 'library.view'] });
    expect(visibleSearchKinds(limited, 34)).toEqual(['vehicle', 'service', 'spec', 'library']);
    expect(visibleSearchKinds(limited, 33)).toEqual(['vehicle', 'service', 'spec']);
  });

  it('translates known kinds and falls back safely for unknown kinds', () => {
    expect(searchKindLabel('service', t)).toBe('search.kinds.service');
    expect(searchKindLabel('library', t)).toBe('search.kinds.library');
    expect(searchKindLabel('future_kind', t)).toBe('future_kind');
    expect(searchKindIcon('project')).toBe('construct-outline');
    expect(searchKindIcon('library')).toBe('library-outline');
    expect(searchKindIcon('future_kind')).toBe('search-outline');
  });

  it('maps each hit kind to the right screen route', () => {
    const vehicle = { id: 7, name: 'Golf GTI' };
    expect(searchHitRoute({ kind: 'vehicle', id: 7, vehicle })).toEqual({
      pathname: '/vehicles/[id]',
      params: { id: '7' },
    });
    expect(searchHitRoute({ kind: 'service', id: 42, vehicle })).toEqual({
      pathname: '/service-logs/[id]',
      params: { id: '42' },
    });
    expect(searchHitRoute({ kind: 'project', id: 15, vehicle })).toEqual({
      pathname: '/repairs/[id]',
      params: { id: '15' },
    });
    expect(searchHitRoute({ kind: 'accessory', id: 9, vehicle })).toEqual({
      pathname: '/accessories/[id]',
      params: { id: '9' },
    });
    expect(searchHitRoute({ kind: 'spec', id: 99, vehicle })).toEqual({
      pathname: '/vehicles/[id]/specs',
      params: { id: '7' },
    });
    expect(searchHitRoute({ kind: 'library', id: 12, vehicle: null, page: 42 })).toEqual({
      pathname: '/library/[id]',
      params: { id: '12', page: '42' },
    });
    expect(searchHitRoute({ kind: 'library', id: 12, vehicle: null })).toEqual({
      pathname: '/library/[id]',
      params: { id: '12' },
    });
    expect(searchHitRoute({ kind: 'unknown', id: 1, vehicle })).toEqual({
      pathname: '/vehicles/[id]',
      params: { id: '7' },
    });
    expect(searchHitRoute({ kind: 'unknown', id: 1, vehicle: null })).toBeNull();
  });
});
