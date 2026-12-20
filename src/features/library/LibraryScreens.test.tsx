import '@/i18n';

import { fireEvent, render } from '@testing-library/react-native';
import React from 'react';

import LibraryDocumentDetailScreen from '../../../app/library/[id]';
import LibraryScreen from '../../../app/library/index';
import WebDAVImportScreen from '../../../app/library/webdav';
import WebDAVSettingsScreen from '../../../app/webdav';

const mockPush = jest.fn();
const mockBack = jest.fn();
const mockReplace = jest.fn();
let mockParams: Record<string, string | undefined> = {};

jest.mock('expo-router', () => ({
  Stack: { Screen: () => null },
  useRouter: () => ({ push: mockPush, back: mockBack, replace: mockReplace }),
  useLocalSearchParams: () => mockParams,
}));

jest.mock('@/api/OfflineContext', () => ({
  useOffline: () => ({ isOffline: false, markOnline: jest.fn(), markOffline: jest.fn() }),
}));

let mockAuthState = {
  user: {
    id: 1,
    role: 'admin',
    role_builtin_key: 'admin',
    permissions: ['library.view', 'library.write', 'library.delete', 'library.manage'],
    locale: 'en',
    date_format: 'YYYY-MM-DD',
    number_format: 'point',
  },
  serverUrl: 'https://torq.example.com',
  token: 'tok',
  userAgent: 'torq/1.6.2',
  instance: {
    api_version: 38,
    demo_mode: false,
    library_max_upload_mb: 50,
    ocr: true,
    markdown: false,
    webdav: { label: 'Nextcloud' },
  },
  serverInfo: { api_version: 38 },
};

jest.mock('@/auth', () => ({
  useAuth: () => mockAuthState,
  canSeeArea: () => true,
  hasUserPermission: () => true,
}));

jest.mock('@/features/read/hooks', () => ({
  useVehicles: () => ({
    data: [{ id: 10, make: 'VW', model: 'Golf GTI', archived: false, permissions: ['library.write'] }],
  }),
}));

const mockDocuments = [
  {
    id: 1,
    vehicle_id: 10,
    title: 'Golf Workshop Manual',
    note: 'Torque specs inside',
    file_name: 'golf.pdf',
    size_bytes: 2_097_152,
    page_count: 120,
    pages_without_text: 2,
    source: 'upload',
    source_path: '',
    status: 'ready',
    failure: '',
    bookmark_count: 1,
    created_by_id: 1,
    created_at: '2026-12-10T10:00:00Z',
    updated_at: '2026-12-10T10:00:00Z',
    indexed_at: '2026-12-10T10:05:00Z',
    can_edit: true,
    can_delete: true,
  },
  {
    id: 2,
    vehicle_id: null,
    title: 'DIN Torque Tables',
    note: '',
    file_name: 'din.pdf',
    size_bytes: 512_000,
    page_count: 0,
    pages_without_text: 0,
    source: 'webdav',
    source_path: 'General/din.pdf',
    status: 'failed',
    failure: 'library.encrypted',
    bookmark_count: 0,
    created_by_id: 1,
    created_at: '2026-12-11T10:00:00Z',
    updated_at: '2026-12-11T10:00:00Z',
    indexed_at: null,
    can_edit: true,
    can_delete: true,
  },
];

let mockWebdavCreds = { configured: true, username: 'marek', verified_at: '2026-12-15T08:00:00Z' };

jest.mock('@/features/library/hooks', () => ({
  useLibraryDocuments: () => ({
    data: mockDocuments,
    isPending: false,
    isRefetching: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useLibraryDocument: () => ({
    data: mockDocuments[0],
    isPending: false,
    isRefetching: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useLibraryPages: () => ({
    data: [
      { page: 1, has_text: true, text_source: 'pdf', caption: 'Front brake caliper' },
      { page: 2, has_text: false, text_source: 'none', caption: '' },
    ],
    isPending: false,
    refetch: jest.fn(),
  }),
  useLibraryPage: (_id: number, page: number) => ({
    data:
      page === 1
        ? {
            page: 1,
            has_text: true,
            text_source: 'pdf',
            caption: 'Front brake caliper',
            text: 'Caliper carrier bolt: 190 Nm',
          }
        : {
            page: 2,
            has_text: false,
            text_source: 'none',
            caption: '',
            text: '',
          },
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useLibraryBookmarks: () => ({
    data: [{ id: 9, page: 1, label: 'Brake torque', created_at: '2026-12-10T11:00:00Z' }],
    isPending: false,
    refetch: jest.fn(),
  }),
  useLibrarySearch: () => ({
    data: { items: [], truncated: false },
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useWebDAVCredentials: () => ({
    data: mockWebdavCreds,
    isPending: false,
    isError: false,
    refetch: jest.fn(),
  }),
  useWebDAVFiles: () => ({
    data: {
      path: '',
      items: [
        { name: 'VW', path: 'VW', type: 'folder' },
        { name: 'Wiring.pdf', path: 'Wiring.pdf', type: 'file', size_bytes: 1_048_576 },
      ],
    },
    isPending: false,
    isRefetching: false,
    isError: false,
    refetch: jest.fn(),
  }),
}));

const mockSaveCaption = jest.fn().mockResolvedValue({});
const mockCreateBookmark = jest.fn().mockResolvedValue({});
const mockSaveWebdav = jest.fn().mockResolvedValue({});
const mockImportWebdav = jest.fn().mockResolvedValue({});

jest.mock('@/features/library/mutations', () => ({
  useUpdateLibraryDocument: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useDeleteLibraryDocument: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useReindexLibraryDocument: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useUpdateLibraryPageCaption: () => ({ mutateAsync: mockSaveCaption, isPending: false }),
  useCreateLibraryBookmark: () => ({ mutateAsync: mockCreateBookmark, isPending: false }),
  useUpdateLibraryBookmark: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useDeleteLibraryBookmark: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useSaveWebDAVCredentials: () => ({ mutateAsync: mockSaveWebdav, isPending: false }),
  useDeleteWebDAVCredentials: () => ({ mutateAsync: jest.fn(), isPending: false }),
  useImportWebDAVFile: () => ({ mutateAsync: mockImportWebdav, isPending: false }),
}));

jest.mock('@/features/library/downloadLibraryPdf', () => ({
  downloadAndShareLibraryPdf: jest.fn().mockResolvedValue(undefined),
}));

describe('Library screens', () => {
  beforeEach(() => {
    jest.clearAllMocks();
    mockParams = {};
    mockWebdavCreds = {
      configured: true,
      username: 'marek',
      verified_at: '2026-12-15T08:00:00Z',
    };
  });

  it('renders library documents with status, vehicle scope, upload, and WebDAV actions', async () => {
    const { getByText, getByTestId } = await render(<LibraryScreen />);

    expect(getByText('Golf Workshop Manual')).toBeTruthy();
    expect(getByText('DIN Torque Tables')).toBeTruthy();
    expect(getByTestId('library-upload-button')).toBeTruthy();
    expect(getByTestId('library-webdav-button')).toBeTruthy();

    await fireEvent.press(getByTestId('library-doc-1'));
    expect(mockPush).toHaveBeenCalledWith({
      pathname: '/library/[id]',
      params: { id: '1' },
    });
  });

  it('renders document detail with page text, caption editing, and bookmarks', async () => {
    mockParams = { id: '1', page: '1' };
    const { getByText, getByTestId } = await render(<LibraryDocumentDetailScreen />);

    expect(getByText('Golf Workshop Manual')).toBeTruthy();
    expect(getByText('Caliper carrier bolt: 190 Nm')).toBeTruthy();
    expect(getByText('Front brake caliper')).toBeTruthy();

    await fireEvent.press(getByTestId('library-edit-caption-button'));
    await fireEvent.changeText(getByTestId('library-caption-input'), 'Front brake torque');
    await fireEvent.press(getByTestId('library-caption-save-button'));
    expect(mockSaveCaption).toHaveBeenCalledWith({
      documentId: 1,
      page: 1,
      caption: 'Front brake torque',
    });

    await fireEvent.press(getByTestId('library-tab-bookmarks'));
    expect(getByText('Brake torque')).toBeTruthy();
  });

  it('renders WebDAV credentials settings screen when connected', async () => {
    const { getByText, getByTestId } = await render(<WebDAVSettingsScreen />);
    expect(getByText('Connected')).toBeTruthy();
    expect(getByTestId('webdav-replace-button')).toBeTruthy();
    expect(getByTestId('webdav-remove-button')).toBeTruthy();
  });

  it('renders WebDAV import browser and selects PDFs for import', async () => {
    const { getByText, getByTestId } = await render(<WebDAVImportScreen />);
    expect(getByText('VW')).toBeTruthy();
    expect(getByText('Wiring.pdf')).toBeTruthy();

    await fireEvent.press(getByTestId('webdav-entry-Wiring.pdf'));
    expect(getByTestId('webdav-import-submit-button')).toBeTruthy();
  });

  it('prompts to open settings when WebDAV is not configured', async () => {
    mockWebdavCreds = { configured: false, username: '', verified_at: '' };
    const { getByTestId } = await render(<WebDAVImportScreen />);
    await fireEvent.press(getByTestId('webdav-open-settings-button'));
    expect(mockPush).toHaveBeenCalledWith('/webdav');
  });
});
