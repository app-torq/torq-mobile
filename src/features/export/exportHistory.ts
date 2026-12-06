import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

export type ExportFormat = 'pdf' | 'csv' | 'json';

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

  const base = params.serverUrl.replace(/\/+$/, '');
  const url = `${base}/api/v1/vehicles/${params.vehicleId}/history?format=${params.format}&download=1`;
  const filename = `torq-${params.vehicleSlug}-history.${params.format}`;
  const destination = new File(Paths.cache, filename);

  const downloaded = await File.downloadFileAsync(url, destination, {
    idempotent: true,
    headers: {
      Authorization: `Bearer ${params.token}`,
      'User-Agent': params.userAgent,
    },
  });

  await Sharing.shareAsync(downloaded.uri, {
    mimeType: FORMAT_MIME[params.format],
    dialogTitle: filename,
  });
}
