import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export interface DownloadAttachmentParams {
  serverUrl: string;
  token: string;
  userAgent: string;
  path: string;
  attachmentId: number;
  originalName: string;
  mimeType: string;
}

const NON_INLINE_IMAGE_MIMES = new Set(['image/heic', 'image/heif']);
const ZIP_MIMES = new Set(['application/zip', 'application/x-zip-compressed']);

/**
 * Returns true for image types that React Native's `<Image>` can render inline.
 * HEIC/HEIF, PDFs, ZIP archives, and unknown types are handled as file downloads.
 */
export function isInlineImageMime(mimeType: string): boolean {
  const normalized = mimeType.toLowerCase().trim();
  return normalized.startsWith('image/') && !NON_INLINE_IMAGE_MIMES.has(normalized);
}

export function isZipAttachment(mimeType: string, originalName?: string): boolean {
  const normalized = mimeType.toLowerCase().trim();
  if (ZIP_MIMES.has(normalized)) return true;
  return Boolean(originalName && /\.zip$/i.test(originalName.trim()));
}

export function sanitizeAttachmentFilename(
  originalName: string,
  attachmentId: number,
  mimeType: string,
): string {
  // Take basename only and strip characters that could break cache file paths.
  const base = originalName
    .split(/[\\/]/)
    .pop()
    ?.replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^\.+/, '')
    .trim();

  if (base && base.length > 0) {
    return base;
  }

  const normalized = mimeType.toLowerCase().trim();
  if (ZIP_MIMES.has(normalized)) return `attachment-${attachmentId}.zip`;
  if (normalized === 'application/pdf') return `attachment-${attachmentId}.pdf`;
  return `attachment-${attachmentId}`;
}

export function formatFileSize(bytes: number): string {
  if (!Number.isFinite(bytes) || bytes < 0) return '0 B';
  if (bytes < 1024) return `${Math.round(bytes)} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${kb < 10 ? kb.toFixed(1) : Math.round(kb)} KB`;
  const mb = kb / 1024;
  return `${mb < 10 ? mb.toFixed(1) : Math.round(mb)} MB`;
}

/**
 * Downloads an authenticated attachment (e.g. a spec ZIP archive or PDF) to the
 * app cache and opens the native share sheet so the user can save or open it.
 */
export async function downloadAndShareAttachment(
  params: DownloadAttachmentParams,
): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('SHARING_UNAVAILABLE');
  }

  const uri = /^https?:\/\//i.test(params.path)
    ? params.path
    : `${params.serverUrl.replace(/\/+$/, '')}${params.path.startsWith('/') ? params.path : `/${params.path}`}`;

  const filename = sanitizeAttachmentFilename(
    params.originalName,
    params.attachmentId,
    params.mimeType,
  );
  const destination = new File(Paths.cache, filename);

  const downloaded = await File.downloadFileAsync(uri, destination, {
    idempotent: true,
    headers: {
      Authorization: `Bearer ${params.token}`,
      'User-Agent': params.userAgent,
    },
  });

  await Sharing.shareAsync(downloaded.uri, {
    mimeType: params.mimeType || 'application/octet-stream',
    dialogTitle: filename,
  });
}
