import { isApiError } from '@/api/errors';

import { uploadLibraryDocument } from './uploadLibraryDocument';

describe('uploadLibraryDocument', () => {
  it('appends title, note, and vehicle_id before file in multipart FormData', async () => {
    const appendedKeys: string[] = [];
    const origAppend = FormData.prototype.append;
    const appendSpy = jest
      .spyOn(FormData.prototype, 'append')
      .mockImplementation(function (this: FormData, name: string, value: unknown) {
        appendedKeys.push(name);
        return origAppend.call(this, name, value as Blob);
      });

    const mockDoc = {
      id: 7,
      vehicle_id: 3,
      title: 'Golf Service Manual',
      note: 'Covers 2.0 TSI',
      file_name: 'manual.pdf',
      size_bytes: 1024,
      page_count: 0,
      pages_without_text: 0,
      source: 'upload',
      source_path: '',
      status: 'queued',
      failure: '',
      bookmark_count: 0,
      created_by_id: 1,
      created_at: '2026-12-20T00:00:00Z',
      updated_at: '2026-12-20T00:00:00Z',
      indexed_at: null,
      can_edit: true,
      can_delete: true,
    };

    const mockFetch = jest.fn().mockResolvedValue({
      ok: true,
      status: 201,
      json: async () => ({ document: mockDoc }),
    }) as unknown as typeof globalThis.fetch;

    try {
      const result = await uploadLibraryDocument({
        serverUrl: 'https://torq.example.com/',
        token: 'secret-token',
        userAgent: 'torq/1.6.2',
        uri: 'file:///cache/manual.pdf',
        fileName: 'manual.pdf',
        title: '  Golf Service Manual  ',
        note: 'Covers 2.0 TSI',
        vehicleId: 3,
        fetch: mockFetch,
      });

      expect(result).toEqual(mockDoc);
      expect(appendedKeys).toEqual(['title', 'note', 'vehicle_id', 'file']);
      expect(mockFetch).toHaveBeenCalledWith(
        'https://torq.example.com/api/v1/library/documents',
        expect.objectContaining({
          method: 'POST',
          headers: expect.objectContaining({
            Authorization: 'Bearer secret-token',
            'User-Agent': 'torq/1.6.2',
          }),
        }),
      );
    } finally {
      appendSpy.mockRestore();
    }
  });

  it('throws structured ApiError for 403 demo.uploads_locked', async () => {
    const mockFetch = jest.fn().mockResolvedValue({
      ok: false,
      status: 403,
      json: async () => ({ error: { code: 'demo.uploads_locked' } }),
    }) as unknown as typeof globalThis.fetch;

    try {
      await uploadLibraryDocument({
        serverUrl: 'https://demo.torq-app.tech',
        token: 'tok',
        userAgent: 'torq/1.6.2',
        uri: 'file:///manual.pdf',
        fileName: 'manual.pdf',
        fetch: mockFetch,
      });
      fail('expected error');
    } catch (err) {
      expect(isApiError(err)).toBe(true);
      if (isApiError(err)) {
        expect(err.status).toBe(403);
        expect(err.code).toBe('demo.uploads_locked');
      }
    }
  });

  it('throws network error when fetch rejects', async () => {
    const mockFetch = jest
      .fn()
      .mockRejectedValue(new Error('offline')) as unknown as typeof globalThis.fetch;

    try {
      await uploadLibraryDocument({
        serverUrl: 'https://torq.example.com',
        token: 'tok',
        userAgent: 'torq/1.6.2',
        uri: 'file:///manual.pdf',
        fileName: 'manual.pdf',
        fetch: mockFetch,
      });
      fail('expected error');
    } catch (err) {
      expect(isApiError(err)).toBe(true);
      if (isApiError(err)) {
        expect(err.status).toBe(0);
      }
    }
  });
});
