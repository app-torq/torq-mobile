import { ApiError, isApiError, networkError, parseApiError } from './errors';

describe('ApiError and parseApiError', () => {
  it('parses structured torq error payloads with fields and params', () => {
    const err = parseApiError(422, {
      error: {
        code: 'validation.failed',
        fields: { odometer_km: 'validation.min' },
        params: { retry_after_s: 30 },
      },
    });

    expect(isApiError(err)).toBe(true);
    expect(err.status).toBe(422);
    expect(err.code).toBe('validation.failed');
    expect(err.fields).toEqual({ odometer_km: 'validation.min' });
    expect(err.params).toEqual({ retry_after_s: 30 });
  });

  it('falls back to request.too_large on 413, internal on 5xx, and request.failed on other 4xx when body is missing', () => {
    expect(parseApiError(413, null).code).toBe('request.too_large');
    expect(parseApiError(502, null).code).toBe('internal');
    expect(parseApiError(400, undefined).code).toBe('request.failed');
    expect(parseApiError(400, { error: { code: '' } }).code).toBe('request.failed');
  });

  it('prefers the torq error body over the 413 status fallback', () => {
    const err = parseApiError(413, {
      error: { code: 'attachment.too_large', params: { max_mb: 10 } },
    });
    expect(err.status).toBe(413);
    expect(err.code).toBe('attachment.too_large');
    expect(err.params).toEqual({ max_mb: 10 });
  });

  it('ignores malformed fields and params entries', () => {
    const err = parseApiError(400, {
      error: {
        code: 'validation.failed',
        fields: { a: 'ok', b: 123 },
        params: { retry_after_s: 15, bad: { nested: true } },
      },
    });
    expect(err.fields).toEqual({ a: 'ok' });
    expect(err.params).toEqual({ retry_after_s: 15 });
  });

  it('builds a network error with code network.unreachable', () => {
    const err = networkError();
    expect(err).toBeInstanceOf(ApiError);
    expect(err.status).toBe(0);
    expect(err.code).toBe('network.unreachable');
  });
});
