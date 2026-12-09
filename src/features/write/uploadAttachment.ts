import { networkError, parseApiError } from '@/api/errors';
import type { components } from '@/api/schema';

export type Attachment = components['schemas']['Attachment'];

export interface UploadAttachmentParams {
  serverUrl: string;
  token: string;
  userAgent: string;
  endpoint:
    | `/service-logs/${number}/attachments`
    | `/repairs/${number}/attachments`
    | `/tyre-sets/${number}/attachments`;
  uri: string;
  fileName: string;
  mimeType: string;
  caption?: string;
  fetch?: typeof globalThis.fetch;
}

/**
 * Uploads an image or PDF as multipart/form-data to a torq attachment endpoint.
 */
export async function uploadAttachment(params: UploadAttachmentParams): Promise<Attachment> {
  const form = new FormData();
  // React Native FormData accepts `{ uri, name, type }` objects for file uploads.
  const rnFile = {
    uri: params.uri,
    name: params.fileName,
    type: params.mimeType,
  } as unknown as Blob;
  form.append('file', rnFile);
  if (params.caption?.trim()) {
    form.append('caption', params.caption.trim());
  }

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

  const parsed = body as { attachment: Attachment };
  return parsed.attachment;
}
