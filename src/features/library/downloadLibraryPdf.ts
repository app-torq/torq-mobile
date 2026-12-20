import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export interface DownloadLibraryPdfParams {
  serverUrl: string;
  token: string;
  userAgent: string;
  documentId: number;
  fileName: string;
}

export function sanitizeLibraryPdfFilename(fileName: string, documentId: number): string {
  const base = fileName
    .split(/[\\/]/)
    .pop()
    ?.replace(/[^a-zA-Z0-9._-]+/g, '_')
    .replace(/^\.+/, '')
    .trim();

  if (base && base.length > 0) {
    return /\.pdf$/i.test(base) ? base : `${base}.pdf`;
  }
  return `document-${documentId}.pdf`;
}

/**
 * Downloads an authenticated library PDF to the app cache and opens the native
 * share / viewer sheet so the user can read or save it.
 */
export async function downloadAndShareLibraryPdf(
  params: DownloadLibraryPdfParams,
): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('SHARING_UNAVAILABLE');
  }

  const baseUrl = params.serverUrl.replace(/\/+$/, '');
  const uri = `${baseUrl}/api/v1/library/documents/${params.documentId}/file?download=1`;
  const filename = sanitizeLibraryPdfFilename(params.fileName, params.documentId);
  const destination = new File(Paths.cache, filename);

  const downloaded = await File.downloadFileAsync(uri, destination, {
    idempotent: true,
    headers: {
      Authorization: `Bearer ${params.token}`,
      'User-Agent': params.userAgent,
    },
  });

  await Sharing.shareAsync(downloaded.uri, {
    mimeType: 'application/pdf',
    dialogTitle: filename,
  });
}
