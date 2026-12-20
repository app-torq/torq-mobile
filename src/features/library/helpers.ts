import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';
import { hasUserPermission } from '@/auth';
import type { BadgeTone } from '@/theme';

export type LibraryDocument = components['schemas']['LibraryDocument'];
export type LibraryPage = components['schemas']['LibraryPage'];
export type LibraryPageText = components['schemas']['LibraryPageText'];
export type LibraryBookmark = components['schemas']['LibraryBookmark'];
export type LibrarySearchHit = components['schemas']['LibrarySearchHit'];
export type WebDAVCredentials = components['schemas']['WebDAVCredentials'];
export type WebDAVEntry = components['schemas']['WebDAVEntry'];

type User = components['schemas']['User'];
type Vehicle = components['schemas']['Vehicle'];
type InstanceInfo = components['schemas']['InstanceInfo'];

export const LIBRARY_MIN_API_VERSION = 34;

const KNOWN_STATUSES = new Set(['queued', 'indexing', 'ocr', 'ready', 'failed']);
const INDEXING_STATUSES = new Set(['queued', 'indexing', 'ocr']);
const KNOWN_SOURCES = new Set(['upload', 'webdav']);
const KNOWN_TEXT_SOURCES = new Set(['pdf', 'ocr', 'none']);

export function isIndexingStatus(status: string): boolean {
  return INDEXING_STATUSES.has(status);
}

export function documentStatusTone(status: string): BadgeTone {
  switch (status) {
    case 'ready':
      return 'success';
    case 'failed':
      return 'danger';
    case 'queued':
    case 'indexing':
    case 'ocr':
      return 'info';
    default:
      return 'neutral';
  }
}

export function documentStatusLabel(status: string, t: TFunction): string {
  if (KNOWN_STATUSES.has(status)) {
    return t(`library.status.${status}`);
  }
  return status;
}

export function documentSourceLabel(source: string, t: TFunction): string {
  if (KNOWN_SOURCES.has(source)) {
    return t(`library.source.${source}`);
  }
  return source;
}

export function pageTextSourceLabel(source: string, t: TFunction): string {
  if (KNOWN_TEXT_SOURCES.has(source)) {
    return t(`library.textSource.${source}`);
  }
  return source;
}

/**
 * Strips any path prefix and trailing `.pdf` extension to suggest a document title.
 */
export function defaultTitleFromFilename(fileName: string): string {
  const base = fileName.split(/[\\/]/).pop()?.trim() ?? '';
  return base.replace(/\.pdf$/i, '').trim();
}

export function uploadsEnabledOnInstance(
  instance: Pick<InstanceInfo, 'demo_mode' | 'library_max_upload_mb'> | null | undefined,
): boolean {
  if (instance?.demo_mode) return false;
  if (instance?.library_max_upload_mb === 0) return false;
  return true;
}

export function canUploadGeneralDocuments(
  user: User | null,
  instance: Pick<InstanceInfo, 'demo_mode' | 'library_max_upload_mb'> | null | undefined,
): boolean {
  if (!uploadsEnabledOnInstance(instance)) return false;
  return hasUserPermission(user, 'library.manage');
}

export function writableLibraryVehicles(
  user: User | null,
  vehicles: readonly Vehicle[] | undefined,
): Vehicle[] {
  if (!user || !vehicles) return [];
  return vehicles.filter(
    (v) => !v.archived && hasUserPermission(user, 'library.write', v),
  );
}

export function canUploadLibraryDocuments(params: {
  user: User | null;
  vehicles?: readonly Vehicle[];
  instance?: Pick<InstanceInfo, 'demo_mode' | 'library_max_upload_mb'> | null;
}): boolean {
  const { user, vehicles, instance } = params;
  if (!user || !uploadsEnabledOnInstance(instance)) return false;
  if (hasUserPermission(user, 'library.manage')) return true;
  if (vehicles) {
    return writableLibraryVehicles(user, vehicles).length > 0;
  }
  return hasUserPermission(user, 'library.write');
}

/**
 * Returns the parent folder path for a relative WebDAV path (empty string at root).
 */
export function parentWebDAVPath(path: string): string {
  const cleaned = path.replace(/^\/+|\/+$/g, '');
  if (!cleaned) return '';
  const idx = cleaned.lastIndexOf('/');
  return idx === -1 ? '' : cleaned.slice(0, idx);
}

export interface WebDAVBreadcrumb {
  name: string;
  path: string;
}

export function webdavBreadcrumbs(path: string): WebDAVBreadcrumb[] {
  const cleaned = path.replace(/^\/+|\/+$/g, '');
  if (!cleaned) return [];
  const parts = cleaned.split('/').filter(Boolean);
  return parts.map((name, index) => ({
    name,
    path: parts.slice(0, index + 1).join('/'),
  }));
}
