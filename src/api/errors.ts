export interface ApiErrorBody {
  error?: {
    code?: unknown;
    fields?: unknown;
    params?: unknown;
  };
}

export class ApiError extends Error {
  readonly status: number;
  readonly code: string;
  readonly fields: Record<string, string>;
  readonly params: Record<string, string | number>;
  readonly listParams: Record<string, string[]>;

  constructor(opts: {
    status: number;
    code: string;
    fields?: Record<string, string>;
    params?: Record<string, string | number>;
    listParams?: Record<string, string[]>;
  }) {
    super(opts.code);
    this.name = 'ApiError';
    this.status = opts.status;
    this.code = opts.code;
    this.fields = opts.fields ?? {};
    this.params = opts.params ?? {};
    this.listParams = opts.listParams ?? {};
  }
}

export function isApiError(value: unknown): value is ApiError {
  return value instanceof ApiError;
}

function parseFields(raw: unknown): Record<string, string> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'string') {
      out[k] = v;
    }
  }
  return out;
}

function parseParams(raw: unknown): Record<string, string | number> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string | number> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (typeof v === 'string' || typeof v === 'number') {
      out[k] = v;
    }
  }
  return out;
}

function parseListParams(raw: unknown): Record<string, string[]> {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return {};
  const out: Record<string, string[]> = {};
  for (const [k, v] of Object.entries(raw as Record<string, unknown>)) {
    if (Array.isArray(v) && v.every((item) => typeof item === 'string')) {
      out[k] = v;
    }
  }
  return out;
}

// Picks an error code from the HTTP status when no torq error body is present,
// such as responses from a reverse proxy (413 body limit, 502/504 gateway errors).
function fallbackErrorCode(status: number): string {
  if (status === 413) return 'request.too_large';
  if (status >= 500) return 'internal';
  return 'request.failed';
}

export function parseApiError(status: number, body: unknown): ApiError {
  const errObj =
    body && typeof body === 'object' && 'error' in body
      ? (body as ApiErrorBody).error
      : undefined;

  const code =
    errObj && typeof errObj.code === 'string' && errObj.code.trim().length > 0
      ? errObj.code.trim()
      : fallbackErrorCode(status);

  return new ApiError({
    status,
    code,
    fields: parseFields(errObj?.fields),
    params: parseParams(errObj?.params),
    listParams: parseListParams(errObj?.params),
  });
}

export function networkError(): ApiError {
  return new ApiError({ status: 0, code: 'network.unreachable' });
}
