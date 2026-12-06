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

  it('throws ApiError on server error responses', async () => {
    const fetchMock = jest.fn().mockResolvedValue(
      new Response(JSON.stringify({ error: { code: 'attachment.too_large' } }), {
        status: 413,
        headers: { 'Content-Type': 'application/json' },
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
    ).rejects.toThrow(ApiError);
  });
});
