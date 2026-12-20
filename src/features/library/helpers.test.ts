import type { TFunction } from 'i18next';

import type { components } from '@/api/schema';

import {
  canUploadGeneralDocuments,
  canUploadLibraryDocuments,
  defaultTitleFromFilename,
  documentSourceLabel,
  documentStatusLabel,
  documentStatusTone,
  isIndexingStatus,
  pageTextSourceLabel,
  parentWebDAVPath,
  uploadsEnabledOnInstance,
  webdavBreadcrumbs,
  writableLibraryVehicles,
} from './helpers';

type User = components['schemas']['User'];
type Vehicle = components['schemas']['Vehicle'];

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

function makeVehicle(overrides: Partial<Vehicle> = {}): Vehicle {
  return {
    id: 1,
    make: 'VW',
    model: 'Golf',
    archived: false,
    permissions: [],
    ...overrides,
  } as Vehicle;
}

describe('library helpers', () => {
  it('identifies active indexing statuses and maps tones/labels safely', () => {
    expect(isIndexingStatus('queued')).toBe(true);
    expect(isIndexingStatus('indexing')).toBe(true);
    expect(isIndexingStatus('ocr')).toBe(true);
    expect(isIndexingStatus('ready')).toBe(false);
    expect(isIndexingStatus('failed')).toBe(false);

    expect(documentStatusTone('ready')).toBe('success');
    expect(documentStatusTone('failed')).toBe('danger');
    expect(documentStatusTone('ocr')).toBe('info');
    expect(documentStatusTone('unknown_state')).toBe('neutral');

    expect(documentStatusLabel('ready', t)).toBe('library.status.ready');
    expect(documentStatusLabel('future_status', t)).toBe('future_status');

    expect(documentSourceLabel('upload', t)).toBe('library.source.upload');
    expect(documentSourceLabel('webdav', t)).toBe('library.source.webdav');
    expect(documentSourceLabel('other', t)).toBe('other');

    expect(pageTextSourceLabel('pdf', t)).toBe('library.textSource.pdf');
    expect(pageTextSourceLabel('ocr', t)).toBe('library.textSource.ocr');
    expect(pageTextSourceLabel('none', t)).toBe('library.textSource.none');
    expect(pageTextSourceLabel('custom', t)).toBe('custom');
  });

  it('derives default titles from PDF filenames', () => {
    expect(defaultTitleFromFilename('Workshop Manual.PDF')).toBe('Workshop Manual');
    expect(defaultTitleFromFilename('/path/to/wiring-diagram.pdf')).toBe('wiring-diagram');
    expect(defaultTitleFromFilename('plain')).toBe('plain');
  });

  it('enforces demo_mode, library_max_upload_mb, and permissions', () => {
    const admin = makeUser({ role: 'admin' });
    const writer = makeUser({ permissions: ['library.view', 'library.write'] });
    const manager = makeUser({ permissions: ['library.view', 'library.manage'] });
    const viewer = makeUser({ permissions: ['library.view'] });

    const writableV = makeVehicle({ id: 10, permissions: ['library.write'] });
    const readOnlyV = makeVehicle({ id: 11, permissions: [] });
    const archivedV = makeVehicle({
      id: 12,
      archived: true,
      permissions: ['library.write'],
    });

    expect(uploadsEnabledOnInstance({ demo_mode: true, library_max_upload_mb: 50 })).toBe(false);
    expect(uploadsEnabledOnInstance({ demo_mode: false, library_max_upload_mb: 0 })).toBe(false);
    expect(uploadsEnabledOnInstance({ demo_mode: false, library_max_upload_mb: 50 })).toBe(true);

    expect(
      canUploadGeneralDocuments(manager, { demo_mode: false, library_max_upload_mb: 50 }),
    ).toBe(true);
    expect(
      canUploadGeneralDocuments(writer, { demo_mode: false, library_max_upload_mb: 50 }),
    ).toBe(false);

    expect(writableLibraryVehicles(writer, [writableV, readOnlyV, archivedV])).toEqual([
      writableV,
    ]);

    expect(
      canUploadLibraryDocuments({
        user: writer,
        vehicles: [writableV, readOnlyV],
        instance: { demo_mode: false, library_max_upload_mb: 50 },
      }),
    ).toBe(true);
    expect(
      canUploadLibraryDocuments({
        user: viewer,
        vehicles: [readOnlyV],
        instance: { demo_mode: false, library_max_upload_mb: 50 },
      }),
    ).toBe(false);
    expect(
      canUploadLibraryDocuments({
        user: admin,
        vehicles: [],
        instance: { demo_mode: true, library_max_upload_mb: 50 },
      }),
    ).toBe(false);
  });

  it('computes WebDAV parent paths and breadcrumbs', () => {
    expect(parentWebDAVPath('')).toBe('');
    expect(parentWebDAVPath('Manuals')).toBe('');
    expect(parentWebDAVPath('Manuals/VW/Golf')).toBe('Manuals/VW');

    expect(webdavBreadcrumbs('')).toEqual([]);
    expect(webdavBreadcrumbs('Manuals/VW/Golf')).toEqual([
      { name: 'Manuals', path: 'Manuals' },
      { name: 'VW', path: 'Manuals/VW' },
      { name: 'Golf', path: 'Manuals/VW/Golf' },
    ]);
  });
});
