import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import type { components } from '@/api/schema';

export type HandoverDocument = components['schemas']['HandoverDocument'];

export const HANDOVER_MIN_API_VERSION = 40;

export const HANDOVER_SECTIONS = [
  { key: 'service_logs', labelKey: 'vehicles.logbook' },
  { key: 'repairs', labelKey: 'vehicles.repairs' },
  { key: 'inspections', labelKey: 'vehicles.inspections' },
  { key: 'specs', labelKey: 'vehicles.specSheet' },
  { key: 'accessories', labelKey: 'vehicles.accessories' },
  { key: 'tyres', labelKey: 'vehicles.tyres' },
  { key: 'library', labelKey: 'vehicles.library' },
] as const;

export interface HandoverDocumentGroup {
  key: string;
  labelKey: string | null;
  documents: HandoverDocument[];
}

export function handoverDocumentKey(doc: Pick<HandoverDocument, 'kind' | 'id'>): string {
  return `${doc.kind}:${doc.id}`;
}

/**
 * Groups handover documents in the canonical section order, omitting empty
 * sections and appending any unknown sections for forward compatibility.
 */
export function groupHandoverDocuments(
  documents: readonly HandoverDocument[],
): HandoverDocumentGroup[] {
  const knownKeys = new Set<string>(HANDOVER_SECTIONS.map((s) => s.key));
  const groups: HandoverDocumentGroup[] = [];

  for (const section of HANDOVER_SECTIONS) {
    const docs = documents.filter((d) => d.section === section.key);
    if (docs.length > 0) {
      groups.push({ key: section.key, labelKey: section.labelKey, documents: docs });
    }
  }

  const extraSections = new Map<string, HandoverDocument[]>();
  for (const doc of documents) {
    if (!knownKeys.has(doc.section)) {
      const list = extraSections.get(doc.section) ?? [];
      list.push(doc);
      extraSections.set(doc.section, list);
    }
  }
  for (const [key, docs] of extraSections) {
    groups.push({ key, labelKey: null, documents: docs });
  }

  return groups;
}

export interface BuildHandoverUrlParams {
  serverUrl: string;
  vehicleId: number;
  includeCosts?: boolean;
  includeNotes?: boolean;
  includePhoto?: boolean;
  attachmentIds?: readonly number[];
  libraryDocumentIds?: readonly number[];
  language?: string;
}

export function buildHandoverExportUrl(params: BuildHandoverUrlParams): string {
  const base = params.serverUrl.replace(/\/+$/, '');
  const query = new URLSearchParams();
  query.set('include_costs', params.includeCosts === false ? 'false' : 'true');
  query.set('include_notes', params.includeNotes === false ? 'false' : 'true');
  query.set('include_photo', params.includePhoto ? 'true' : 'false');

  if (params.attachmentIds && params.attachmentIds.length > 0) {
    query.set('attachment_ids', params.attachmentIds.join(','));
  }
  if (params.libraryDocumentIds && params.libraryDocumentIds.length > 0) {
    query.set('library_document_ids', params.libraryDocumentIds.join(','));
  }
  if (params.language && params.language.trim().length > 0) {
    query.set('lang', params.language.trim());
  }

  return `${base}/api/v1/vehicles/${params.vehicleId}/handover?${query.toString()}`;
}

export interface ExportHandoverParams extends BuildHandoverUrlParams {
  token: string;
  userAgent: string;
  vehicleSlug: string;
}

/**
 * Downloads the vehicle's handover ZIP package from
 * `GET /api/v1/vehicles/{id}/handover` and opens the native share sheet.
 */
export async function exportHandoverPackage(params: ExportHandoverParams): Promise<void> {
  const available = await Sharing.isAvailableAsync();
  if (!available) {
    throw new Error('SHARING_UNAVAILABLE');
  }

  const url = buildHandoverExportUrl(params);
  const filename = `torq-${params.vehicleSlug}-handover.zip`;
  const destination = new File(Paths.cache, filename);

  const headers: Record<string, string> = {
    Authorization: `Bearer ${params.token}`,
    'User-Agent': params.userAgent,
  };
  if (params.language && params.language.trim().length > 0) {
    headers['Accept-Language'] = params.language.trim();
  }

  const downloaded = await File.downloadFileAsync(url, destination, {
    idempotent: true,
    headers,
  });

  await Sharing.shareAsync(downloaded.uri, {
    mimeType: 'application/zip',
    dialogTitle: filename,
  });
}
