import { networkError, parseApiError } from '@/api/errors';
import type { components } from '@/api/schema';

export type LibraryDocument = components['schemas']['LibraryDocument'];

export interface UploadLibraryDocumentParams {
  serverUrl: string;
  token: string;
  userAgent: string;
  uri: string;
  fileName: string;
  mimeType?: string;
  title?: string;
  note?: string;
  vehicleId?: number | null;
  fetch?: typeof globalThis.fetch;
}

/**
 * Uploads a PDF as multipart/form-data to `POST /api/v1/library/documents`.
 * Text fields (`title`, `note`, `vehicle_id`) are appended before `file` as
 * required by the server's streaming multipart parser.
 */
export async function uploadLibraryDocument(
  params: UploadLibraryDocumentParams,
): Promise<LibraryDocument> {
  const form = new FormData();

  if (params.title?.trim()) {
    form.append('title', params.title.trim());
  }
  if (params.note?.trim()) {
    form.append('note', params.note.trim());
  }
  if (params.vehicleId != null) {
    form.append('vehicle_id', String(params.vehicleId));
  }

  // React Native FormData accepts `{ uri, name, type }` objects for file uploads.
  const rnFile = {
    uri: params.uri,
    name: params.fileName,
    type: params.mimeType || 'application/pdf',
  } as unknown as Blob;
  form.append('file', rnFile);

  const fetchImpl = params.fetch ?? globalThis.fetch;
  const url = `${params.serverUrl.replace(/\/+$/, '')}/api/v1/library/documents`;

  let response: Response;
  try {
    response = await fetchImpl(url, {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${params.token}`,
        'User-Agent': params.userAgent,
        Accept: 'application/json',
      },
      body: form,
    });
  } catch {
    throw networkError();
  }

  let body: unknown = null;
  try {
    body = await response.json();
  } catch {
    body = null;
  }

  if (!response.ok) {
    throw parseApiError(response.status, body);
  }

  if (!body || typeof body !== 'object' || !('document' in body)) {
    throw parseApiError(response.status, body);
  }

  const parsed = body as { document: LibraryDocument };
  return parsed.document;
}
