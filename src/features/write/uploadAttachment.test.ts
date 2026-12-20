import { ApiError } from '@/api/errors';

import { uploadAttachment } from './uploadAttachment';

describe('uploadAttachment', () => {
  it('sends multipart/form-data with bearer token and user agent', async () => {
    const mockAttachment = {
      id: 42,
      caption: 'Receipt',
      created_at: '2026-12-06T00:00:00Z',
      mime_type: 'image/jpeg',
      original_name: 'receipt.jpg',
      size_bytes: 12345,
      url: '/api/v1/attachments/42',
    };

    const fetchMock = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ attachment: mockAttachment }), {
        status: 201,
        headers: { 'Content-Type': 'application/json' },
      }),
    );

    const result = await uploadAttachment({
      serverUrl: 'https://torq.example.com/',
      token: 'tok_secret',
      userAgent: 'torq/0.1.0 (Android 15; Pixel 8)',
      endpoint: '/service-logs/7/attachments',
      uri: 'file:///tmp/receipt.jpg',
      fileName: 'receipt.jpg',
      mimeType: 'image/jpeg',
      caption: 'Receipt',
      fetch: fetchMock,
    });

    expect(result).toEqual(mockAttachment);
    expect(fetchMock).toHaveBeenCalledWith(
      'https://torq.example.com/api/v1/service-logs/7/attachments',
      expect.objectContaining({
        method: 'POST',
        headers: expect.objectContaining({
          Authorization: 'Bearer tok_secret',
          'User-Agent': 'torq/0.1.0 (Android 15; Pixel 8)',
        }),
      }),
    );
  });

  it('throws ApiError with server code on JSON error responses', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(
        JSON.stringify({ error: { code: 'attachment.too_large', params: { max_mb: 10 } } }),
        {
          status: 413,
          headers: { 'Content-Type': 'application/json' },
        },
      ),
    );

    await expect(
      uploadAttachment({
        serverUrl: 'https://torq.example.com',
        token: 'tok_secret',
        userAgent: 'torq/0.1.0',
        endpoint: '/repairs/3/attachments',
        uri: 'file:///tmp/big.jpg',
        fileName: 'big.jpg',
        mimeType: 'image/jpeg',
        fetch: fetchMock,
      }),
    ).rejects.toMatchObject({
      status: 413,
      code: 'attachment.too_large',
      params: { max_mb: 10 },
    });
  });

  it('maps a reverse-proxy 413 HTML response to request.too_large', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response('<html><body>413 Request Entity Too Large</body></html>', {
        status: 413,
        headers: { 'Content-Type': 'text/html' },
      }),
    );

    await expect(
      uploadAttachment({
        serverUrl: 'https://torq.example.com',
        token: 'tok_secret',
        userAgent: 'torq/0.1.0',
        endpoint: '/repairs/3/attachments',
        uri: 'file:///tmp/big.jpg',
        fileName: 'big.jpg',
        mimeType: 'image/jpeg',
        fetch: fetchMock,
      }),
    ).rejects.toMatchObject({
      status: 413,
      code: 'request.too_large',
    });
  });

  it('maps a reverse-proxy 502 HTML response to internal', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response('<html><body>502 Bad Gateway</body></html>', {
        status: 502,
        headers: { 'Content-Type': 'text/html' },
      }),
    );

    await expect(
      uploadAttachment({
        serverUrl: 'https://torq.example.com',
        token: 'tok_secret',
        userAgent: 'torq/0.1.0',
        endpoint: '/repairs/3/attachments',
        uri: 'file:///tmp/big.jpg',
        fileName: 'big.jpg',
        mimeType: 'image/jpeg',
        fetch: fetchMock,
      }),
    ).rejects.toMatchObject({
      status: 502,
      code: 'internal',
    });
  });

  it('throws ApiError when a 2xx response is non-JSON HTML', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response('<html><body>Sign in</body></html>', {
        status: 200,
        headers: { 'Content-Type': 'text/html' },
      }),
    );

    await expect(
      uploadAttachment({
        serverUrl: 'https://torq.example.com',
        token: 'tok_secret',
        userAgent: 'torq/0.1.0',
        endpoint: '/repairs/3/attachments',
        uri: 'file:///tmp/big.jpg',
        fileName: 'big.jpg',
        mimeType: 'image/jpeg',
        fetch: fetchMock,
      }),
    ).rejects.toBeInstanceOf(ApiError);
  });

  it('appends work_log_entry_id before file when provided', async () => {
    const appendedKeys: string[] = [];
    const origAppend = FormData.prototype.append;
    const spy = jest.spyOn(FormData.prototype, 'append').mockImplementation(function (
      this: FormData,
      ...args: Parameters<FormData['append']>
    ) {
      appendedKeys.push(args[0]);
      return origAppend.apply(this, args);
    });

    const fetchMock = jest.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          attachment: {
            id: 77,
            caption: '',
            created_at: '2026-12-06T00:00:00Z',
            mime_type: 'image/jpeg',
            original_name: 'bolt.jpg',
            size_bytes: 1000,
            url: '/api/v1/attachments/77',
            work_log_entry_id: 9,
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    try {
      await uploadAttachment({
        serverUrl: 'https://torq.example.com',
        token: 'tok_secret',
        userAgent: 'torq/0.1.0',
        endpoint: '/repairs/3/attachments',
        uri: 'file:///tmp/bolt.jpg',
        fileName: 'bolt.jpg',
        mimeType: 'image/jpeg',
        workLogEntryId: 9,
        fetch: fetchMock,
      });
      expect(appendedKeys.indexOf('work_log_entry_id')).toBe(0);
      expect(appendedKeys.indexOf('file')).toBeGreaterThan(0);
    } finally {
      spy.mockRestore();
    }
  });

  it('appends phase before file when uploading a condition finding photo', async () => {
    const appendedKeys: string[] = [];
    const origAppend = FormData.prototype.append;
    const spy = jest.spyOn(FormData.prototype, 'append').mockImplementation(function (
      this: FormData,
      ...args: Parameters<FormData['append']>
    ) {
      appendedKeys.push(args[0]);
      return origAppend.apply(this, args);
    });

    const fetchMock = jest.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          attachment: {
            id: 88,
            caption: '',
            created_at: '2026-12-21T00:00:00Z',
            mime_type: 'image/jpeg',
            original_name: 'after.jpg',
            size_bytes: 1000,
            url: '/api/v1/attachments/88',
            phase: 'after',
          },
        }),
        { status: 201, headers: { 'Content-Type': 'application/json' } },
      ),
    );

    try {
      await uploadAttachment({
        serverUrl: 'https://torq.example.com',
        token: 'tok_secret',
        userAgent: 'torq/0.1.0',
        endpoint: '/condition-findings/42/attachments',
        uri: 'file:///tmp/after.jpg',
        fileName: 'after.jpg',
        mimeType: 'image/jpeg',
        phase: 'after',
        fetch: fetchMock,
      });
      expect(appendedKeys.indexOf('phase')).toBe(0);
      expect(appendedKeys.indexOf('file')).toBeGreaterThan(0);
    } finally {
      spy.mockRestore();
    }
  });
});
