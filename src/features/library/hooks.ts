import { useQuery } from '@tanstack/react-query';
import { useCallback } from 'react';

import { unwrapApiCall } from '@/api/client';
import { isApiError } from '@/api/errors';
import { useOffline } from '@/api/OfflineContext';
import { queryKeys } from '@/api/queryKeys';
import { canSeeArea, useAuth } from '@/auth';

import { isIndexingStatus, LIBRARY_MIN_API_VERSION } from './helpers';

const INDEXING_POLL_MS = 4_000;

function useTrackedFetch() {
  const { markOnline, markOffline } = useOffline();

  return useCallback(
    async <T,>(promise: Promise<{ data?: T; error?: unknown; response: Response }>): Promise<T> => {
      try {
        const data = await unwrapApiCall(promise);
        markOnline();
        return data;
      } catch (err) {
        if (isApiError(err) && err.status === 0) {
          markOffline();
        }
        throw err;
      }
    },
    [markOnline, markOffline],
  );
}

export function useLibraryDocuments(filter?: { vehicleId?: number; general?: boolean }) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.libraryDocuments({
      vehicleId: filter?.vehicleId !== undefined ? String(filter.vehicleId) : undefined,
      general: filter?.general,
    }),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      apiVersion >= LIBRARY_MIN_API_VERSION &&
      canSeeArea(user, 'library.view'),
    refetchInterval: (query) => {
      if (isOffline) return false;
      const items = query.state.data;
      if (items?.some((doc) => isIndexingStatus(doc.status))) {
        return INDEXING_POLL_MS;
      }
      return false;
    },
    queryFn: async () => {
      const res = await track(
        client!.GET('/library/documents', {
          params: {
            query: {
              ...(filter?.general
                ? { general: true }
                : filter?.vehicleId !== undefined
                  ? { vehicle_id: filter.vehicleId }
                  : {}),
            },
          },
        }),
      );
      return res.items;
    },
  });
}

export function useLibraryDocument(documentId: number) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const { isOffline } = useOffline();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.libraryDocument(String(documentId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(documentId) &&
      apiVersion >= LIBRARY_MIN_API_VERSION &&
      canSeeArea(user, 'library.view'),
    refetchInterval: (query) => {
      if (isOffline) return false;
      const doc = query.state.data;
      if (doc && isIndexingStatus(doc.status)) {
        return INDEXING_POLL_MS;
      }
      return false;
    },
    queryFn: async () => {
      const res = await track(
        client!.GET('/library/documents/{id}', {
          params: { path: { id: documentId } },
        }),
      );
      return res.document;
    },
  });
}

export function useLibraryPages(documentId: number, enabled = true) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.libraryPages(String(documentId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(documentId) &&
      apiVersion >= LIBRARY_MIN_API_VERSION &&
      canSeeArea(user, 'library.view') &&
      enabled,
    queryFn: async () => {
      const res = await track(
        client!.GET('/library/documents/{id}/pages', {
          params: { path: { id: documentId } },
        }),
      );
      return res.items;
    },
  });
}

export function useLibraryPage(documentId: number, page: number, enabled = true) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.libraryPage(String(documentId), page),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(documentId) &&
      Number.isFinite(page) &&
      page >= 1 &&
      apiVersion >= LIBRARY_MIN_API_VERSION &&
      canSeeArea(user, 'library.view') &&
      enabled,
    queryFn: async () => {
      const res = await track(
        client!.GET('/library/documents/{id}/pages/{page}', {
          params: { path: { id: documentId, page } },
        }),
      );
      return res.page;
    },
  });
}

export function useLibraryBookmarks(documentId: number, enabled = true) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.libraryBookmarks(String(documentId)),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      Number.isFinite(documentId) &&
      apiVersion >= LIBRARY_MIN_API_VERSION &&
      canSeeArea(user, 'library.view') &&
      enabled,
    queryFn: async () => {
      const res = await track(
        client!.GET('/library/documents/{id}/bookmarks', {
          params: { path: { id: documentId } },
        }),
      );
      return res.items;
    },
  });
}

export function useLibrarySearch(
  query: string,
  options?: {
    vehicleId?: number;
    general?: boolean;
    documentIds?: number[];
    enabled?: boolean;
  },
) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;
  const trimmed = query.trim();

  return useQuery({
    queryKey: queryKeys.librarySearch(trimmed, {
      vehicleId: options?.vehicleId !== undefined ? String(options.vehicleId) : undefined,
      general: options?.general,
      documentIds: options?.documentIds,
    }),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      apiVersion >= LIBRARY_MIN_API_VERSION &&
      canSeeArea(user, 'library.view') &&
      trimmed.length >= 2 &&
      trimmed.length <= 200 &&
      (options?.enabled ?? true),
    queryFn: () =>
      track(
        client!.GET('/library/search', {
          params: {
            query: {
              q: trimmed,
              ...(options?.general ? { general: true } : {}),
              ...(options?.vehicleId !== undefined ? { vehicle_id: options.vehicleId } : {}),
              ...(options?.documentIds && options.documentIds.length > 0
                ? { document_id: options.documentIds }
                : {}),
            },
          },
        }),
      ),
  });
}

export function useWebDAVCredentials(enabled = true) {
  const { client, status, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.webdavCredentials,
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      apiVersion >= LIBRARY_MIN_API_VERSION &&
      Boolean(instance?.webdav) &&
      enabled,
    queryFn: () => track(client!.GET('/me/webdav')),
  });
}

export function useWebDAVFiles(path: string, enabled = true) {
  const { client, status, user, instance, serverInfo } = useAuth();
  const track = useTrackedFetch();
  const apiVersion = instance?.api_version ?? serverInfo?.api_version ?? 0;

  return useQuery({
    queryKey: queryKeys.webdavFiles(path),
    enabled:
      status === 'authenticated' &&
      Boolean(client) &&
      apiVersion >= LIBRARY_MIN_API_VERSION &&
      Boolean(instance?.webdav) &&
      canSeeArea(user, 'library.view') &&
      enabled,
    queryFn: () =>
      track(
        client!.GET('/library/webdav/files', {
          params: {
            query: path ? { path } : {},
          },
        }),
      ),
  });
}
