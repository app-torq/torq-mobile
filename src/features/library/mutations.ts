import { useMutation, useQueryClient } from '@tanstack/react-query';

import { unwrapApiCall } from '@/api/client';
import { queryKeys } from '@/api/queryKeys';
import { useAuth } from '@/auth';

import { uploadLibraryDocument } from './uploadLibraryDocument';

export function useUploadLibraryDocument() {
  const { serverUrl, token, userAgent } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      uri: string;
      fileName: string;
      mimeType?: string;
      title?: string;
      note?: string;
      vehicleId?: number | null;
    }) => {
      if (!serverUrl || !token) throw new Error('Not authenticated');
      return uploadLibraryDocument({
        serverUrl,
        token,
        userAgent,
        ...input,
      });
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['library', 'documents'] });
    },
  });
}

export function useUpdateLibraryDocument() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      id: number;
      title?: string;
      note?: string;
      vehicle_id?: number | null;
    }) => {
      if (!client) throw new Error('Not authenticated');
      const { id, ...body } = input;
      const res = await unwrapApiCall(
        client.PATCH('/library/documents/{id}', {
          params: { path: { id } },
          body,
        }),
      );
      return res.document;
    },
    onSuccess: async (doc) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['library', 'documents'] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.libraryDocument(String(doc.id)) }),
      ]);
    },
  });
}

export function useDeleteLibraryDocument() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/library/documents/{id}', {
          params: { path: { id } },
        }),
      );
      return id;
    },
    onSuccess: async (id) => {
      queryClient.removeQueries({ queryKey: queryKeys.libraryDocument(String(id)) });
      await queryClient.invalidateQueries({ queryKey: ['library', 'documents'] });
    },
  });
}

export function useReindexLibraryDocument() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (id: number) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.POST('/library/documents/{id}/reindex', {
          params: { path: { id } },
        }),
      );
      return res.document;
    },
    onSuccess: async (doc) => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: ['library', 'documents'] }),
        queryClient.invalidateQueries({ queryKey: queryKeys.libraryDocument(String(doc.id)) }),
        queryClient.invalidateQueries({ queryKey: queryKeys.libraryPages(String(doc.id)) }),
      ]);
    },
  });
}

export function useUpdateLibraryPageCaption() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { documentId: number; page: number; caption: string }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PUT('/library/documents/{id}/pages/{page}/caption', {
          params: { path: { id: input.documentId, page: input.page } },
          body: { caption: input.caption },
        }),
      );
      return res.page;
    },
    onSuccess: async (_page, vars) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.libraryPages(String(vars.documentId)),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.libraryPage(String(vars.documentId), vars.page),
        }),
      ]);
    },
  });
}

export function useCreateLibraryBookmark() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { documentId: number; page: number; label?: string }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.POST('/library/documents/{id}/bookmarks', {
          params: { path: { id: input.documentId } },
          body: {
            page: input.page,
            ...(input.label !== undefined ? { label: input.label } : {}),
          },
        }),
      );
      return res.bookmark;
    },
    onSuccess: async (_bookmark, vars) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.libraryBookmarks(String(vars.documentId)),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.libraryDocument(String(vars.documentId)),
        }),
        queryClient.invalidateQueries({ queryKey: ['library', 'documents'] }),
      ]);
    },
  });
}

export function useUpdateLibraryBookmark() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      bookmarkId: number;
      documentId: number;
      page?: number;
      label?: string;
    }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.PATCH('/library/bookmarks/{id}', {
          params: { path: { id: input.bookmarkId } },
          body: {
            ...(input.page !== undefined ? { page: input.page } : {}),
            ...(input.label !== undefined ? { label: input.label } : {}),
          },
        }),
      );
      return res.bookmark;
    },
    onSuccess: async (_bookmark, vars) => {
      await queryClient.invalidateQueries({
        queryKey: queryKeys.libraryBookmarks(String(vars.documentId)),
      });
    },
  });
}

export function useDeleteLibraryBookmark() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { bookmarkId: number; documentId: number }) => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(
        client.DELETE('/library/bookmarks/{id}', {
          params: { path: { id: input.bookmarkId } },
        }),
      );
      return input;
    },
    onSuccess: async (_res, vars) => {
      await Promise.all([
        queryClient.invalidateQueries({
          queryKey: queryKeys.libraryBookmarks(String(vars.documentId)),
        }),
        queryClient.invalidateQueries({
          queryKey: queryKeys.libraryDocument(String(vars.documentId)),
        }),
        queryClient.invalidateQueries({ queryKey: ['library', 'documents'] }),
      ]);
    },
  });
}

export function useSaveWebDAVCredentials() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: { username: string; password: string }) => {
      if (!client) throw new Error('Not authenticated');
      return unwrapApiCall(
        client.PUT('/me/webdav', {
          body: input,
        }),
      );
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: queryKeys.webdavCredentials });
    },
  });
}

export function useDeleteWebDAVCredentials() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async () => {
      if (!client) throw new Error('Not authenticated');
      await unwrapApiCall(client.DELETE('/me/webdav'));
    },
    onSuccess: async () => {
      await Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.webdavCredentials }),
        queryClient.removeQueries({ queryKey: ['library', 'webdav', 'files'] }),
      ]);
    },
  });
}

export function useImportWebDAVFile() {
  const { client } = useAuth();
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: async (input: {
      path: string;
      title?: string;
      vehicle_id?: number | null;
    }) => {
      if (!client) throw new Error('Not authenticated');
      const res = await unwrapApiCall(
        client.POST('/library/webdav/import', {
          body: input,
        }),
      );
      return res.document;
    },
    onSuccess: async () => {
      await queryClient.invalidateQueries({ queryKey: ['library', 'documents'] });
    },
  });
}
