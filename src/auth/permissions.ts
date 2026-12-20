import type { components } from '@/api/schema';

type User = components['schemas']['User'];
type Vehicle = components['schemas']['Vehicle'];

export type SeeArea =
  | 'service_logs.view'
  | 'repairs.view'
  | 'reminders.view'
  | 'attachments.view'
  | 'accessories.view'
  | 'tyres.view'
  | 'fuel.view'
  | 'library.view'
  | 'tools.view'
  | 'condition_reports.view'
  | 'inspections.view'
  | 'reports.view'
  | 'costs.view'
  | 'notes.view';

export type WritePermission =
  | 'vehicles.create'
  | 'vehicles.edit'
  | 'vehicles.delete'
  | 'specs.edit'
  | 'service_logs.write'
  | 'service_logs.delete'
  | 'reminders.write'
  | 'repairs.write'
  | 'repairs.delete'
  | 'accessories.write'
  | 'accessories.delete'
  | 'tyres.write'
  | 'tyres.delete'
  | 'fuel.write'
  | 'fuel.delete'
  | 'fuel_logging.manage'
  | 'library.write'
  | 'library.delete'
  | 'library.manage'
  | 'tools.write'
  | 'tools.delete'
  | 'condition_reports.write'
  | 'condition_reports.delete'
  | 'inspections.write'
  | 'inspections.delete'
  | 'inspection_tracking.manage'
  | 'categories.manage'
  | 'repair_lists.manage'
  | 'shares.manage'
  | 'vehicle_access.share'
  | 'history.export'
  | 'catalog.update';

function isAdmin(user: User): boolean {
  return user.role === 'admin' || user.role_builtin_key === 'admin';
}

/**
 * Checks whether the signed-in user may see an area gated by `x-torq-see`.
 * On servers older than API level 12 (`user.permissions` absent), all areas are visible.
 */
export function canSeeArea(user: User | null, area: SeeArea): boolean {
  if (!user) return false;
  if (isAdmin(user)) return true;
  if (!Array.isArray(user.permissions)) return true;
  return user.permissions.includes(area);
}

/**
 * Checks whether the signed-in user holds a write permission (`x-torq-permission`),
 * optionally scoped to a specific vehicle's per-vehicle `permissions` list.
 * On servers older than API level 12 (`user.permissions` absent), writes are allowed.
 */
export function hasUserPermission(
  user: User | null,
  permission: WritePermission,
  vehicle?: Pick<Vehicle, 'permissions'> | null,
): boolean {
  if (!user) return false;
  if (isAdmin(user)) return true;
  if (vehicle && Array.isArray(vehicle.permissions)) {
    return vehicle.permissions.includes(permission);
  }
  if (!Array.isArray(user.permissions)) return true;
  return user.permissions.includes(permission);
}
