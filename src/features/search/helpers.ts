import type Ionicons from '@expo/vector-icons/Ionicons';
import type { TFunction } from 'i18next';
import type { ComponentProps } from 'react';

import type { components } from '@/api/schema';
import { canSeeArea } from '@/auth';

type User = components['schemas']['User'];
type IoniconName = ComponentProps<typeof Ionicons>['name'];

export type SearchHit = components['schemas']['SearchHit'];
export type SearchKind = 'vehicle' | 'service' | 'project' | 'accessory' | 'spec' | 'library';

const KNOWN_KINDS = new Set<string>([
  'vehicle',
  'service',
  'project',
  'accessory',
  'spec',
  'library',
]);

export function visibleSearchKinds(user: User | null, apiVersion = 0): SearchKind[] {
  const kinds: SearchKind[] = ['vehicle'];
  if (canSeeArea(user, 'service_logs.view')) kinds.push('service');
  if (canSeeArea(user, 'repairs.view')) kinds.push('project');
  if (canSeeArea(user, 'accessories.view')) kinds.push('accessory');
  kinds.push('spec');
  if (apiVersion >= 34 && canSeeArea(user, 'library.view')) kinds.push('library');
  return kinds;
}

export function searchKindLabel(kind: string, t: TFunction): string {
  if (KNOWN_KINDS.has(kind)) {
    return t(`search.kinds.${kind}`);
  }
  return kind;
}

export function searchKindIcon(kind: string): IoniconName {
  switch (kind) {
    case 'vehicle':
      return 'car-sport-outline';
    case 'service':
      return 'book-outline';
    case 'project':
      return 'construct-outline';
    case 'accessory':
      return 'extension-puzzle-outline';
    case 'spec':
      return 'document-text-outline';
    case 'library':
      return 'library-outline';
    default:
      return 'search-outline';
  }
}

export type SearchHitDestination =
  | { pathname: '/vehicles/[id]'; params: { id: string } }
  | { pathname: '/service-logs/[id]'; params: { id: string } }
  | { pathname: '/repairs/[id]'; params: { id: string } }
  | { pathname: '/accessories/[id]'; params: { id: string } }
  | { pathname: '/vehicles/[id]/specs'; params: { id: string } }
  | { pathname: '/library/[id]'; params: { id: string; page?: string } };

/**
 * Resolves a SearchHit to its target screen route, falling back safely to the
 * vehicle overview for unknown future hit kinds (or null when no vehicle is attached).
 */
export function searchHitRoute(
  hit: Pick<SearchHit, 'kind' | 'id' | 'vehicle' | 'page'>,
): SearchHitDestination | null {
  switch (hit.kind) {
    case 'vehicle':
      return { pathname: '/vehicles/[id]', params: { id: String(hit.id) } };
    case 'service':
      return { pathname: '/service-logs/[id]', params: { id: String(hit.id) } };
    case 'project':
      return { pathname: '/repairs/[id]', params: { id: String(hit.id) } };
    case 'accessory':
      return { pathname: '/accessories/[id]', params: { id: String(hit.id) } };
    case 'spec':
      return hit.vehicle
        ? { pathname: '/vehicles/[id]/specs', params: { id: String(hit.vehicle.id) } }
        : null;
    case 'library':
      return {
        pathname: '/library/[id]',
        params:
          hit.page !== undefined
            ? { id: String(hit.id), page: String(hit.page) }
            : { id: String(hit.id) },
      };
    default:
      return hit.vehicle
        ? { pathname: '/vehicles/[id]', params: { id: String(hit.vehicle.id) } }
        : null;
  }
}
