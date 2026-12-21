import { networkError, parseApiError } from '@/api/errors';
import type { components } from '@/api/schema';

export type Attachment = components['schemas']['Attachment'];

export type AttachmentEndpoint =
  | `/service-logs/${number}/attachments`
  | `/repairs/${number}/attachments`
  | `/tyre-sets/${number}/attachments`
  | `/condition-reports/${number}/areas/${string}/attachments`
  | `/condition-findings/${number}/attachments`
  | `/damage-marks/${number}/attachments`
  | `/inspections/${number}/attachments`;

export interface UploadAttachmentParams {
  serverUrl: string;
  token: string;
  userAgent: string;
  endpoint: AttachmentEndpoint;
  uri: string;
  fileName: string;
  mimeType: string;
  caption?: string;
  workLogEntryId?: number;
  phase?: 'before' | 'after';
  fetch?: typeof globalThis.fetch;
}

/**
 * Uploads an image or PDF as multipart/form-data to a torq attachment endpoint.
 */
export async function uploadAttachment(params: UploadAttachmentParams): Promise<Attachment> {
  const form = new FormData();
  if (params.workLogEntryId != null) {
    // Server requires work_log_entry_id before the file part in multipart uploads.
    form.append('work_log_entry_id', String(params.workLogEntryId));
  }
  if (params.phase != null) {
    // Server requires phase before the file part in multipart uploads.
    form.append('phase', params.phase);
  }
  if (params.caption?.trim()) {
    form.append('caption', params.caption.trim());
  }
  // React Native FormData accepts `{ uri, name, type }` objects for file uploads.
  const rnFile = {
    uri: params.uri,
    name: params.fileName,
    type: params.mimeType,
  } as unknown as Blob;
  form.append('file', rnFile);

  const fetchImpl = params.fetch ?? globalThis.fetch;
  const url = `${params.serverUrl.replace(/\/+$/, '')}/api/v1${params.endpoint}`;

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

  if (!body || typeof body !== 'object' || !('attachment' in body)) {
    throw parseApiError(response.status, body);
  }

  const parsed = body as { attachment: Attachment };
  return parsed.attachment;
}
