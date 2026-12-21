import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type ExportFormat = 'pdf' | 'csv' | 'json';

export const HISTORY_PDF_PHOTO_MIN_API_VERSION = 32;

const FORMAT_MIME: Record<ExportFormat, string> = {
  pdf: 'application/pdf',
  csv: 'text/csv',
  json: 'application/json',
};

export interface ExportHistoryParams {
  serverUrl: string;
  token: string;
  userAgent: string;
  vehicleId: number;
  vehicleSlug: string;
  format: ExportFormat;
  includePhoto?: boolean;
  apiVersion?: number;
  language?: string;
}

export function buildHistoryExportUrl(
  params: Pick<ExportHistoryParams, 'serverUrl' | 'vehicleId' | 'format' | 'includePhoto' | 'apiVersion'>,
): string {
  const base = params.serverUrl.replace(/\/+$/, '');
  const supportsPhoto =
    params.apiVersion === undefined || params.apiVersion >= HISTORY_PDF_PHOTO_MIN_API_VERSION;
  const photoQuery =
    params.format === 'pdf' && params.includePhoto && supportsPhoto ? '&include_photo=1' : '';
  return `${base}/api/v1/vehicles/${params.vehicleId}/history?format=${params.format}&download=1${photoQuery}`;
}

export function slugifyVehicleName(name: string): string {
  const slug = name
    .toLowerCase()
    .normalize('NFKD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return slug || 'vehicle';
}

/**
 * Downloads the vehicle history in the requested format (PDF, CSV, or JSON)
 * from `GET /api/v1/vehicles/{id}/history` and opens the native share sheet.
 */
export async function exportVehicleHistory(params: ExportHistoryParams): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('SHARING_UNAVAILABLE');
  }

  const url = buildHistoryExportUrl(params);
  const filename = `torq-${params.vehicleSlug}-history.${params.format}`;
  const destination = new File(Paths.cache, filename);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${params.token}`,
    'User-Agent': params.userAgent,
  };
  if (params.language) {
    headers['Accept-Language'] = params.language;
  }

  const downloaded = await File.downloadFileAsync(url, destination, {
    idempotent: true,
    headers,
  });

  await Sharing.shareAsync(downloaded.uri, {
    mimeType: FORMAT_MIME[params.format],
    dialogTitle: filename,
  });
}
