import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import {
  buildHandoverExportUrl,
  exportHandoverPackage,
  groupHandoverDocuments,
  type HandoverDocument,
} from './exportHandover';

jest.mock('expo-file-system', () => ({
  Paths: { cache: 'file:///cache' },
  File: Object.assign(
    jest.fn((dir: string, name: string) => ({ uri: `${dir}/${name}` })),
    {
      downloadFileAsync: jest.fn(async (_url: string, dest: { uri: string }) => ({
        uri: dest.uri,
      })),
    },
  ),
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => undefined),
}));

const sampleDocs: HandoverDocument[] = [
  {
    kind: 'library',
    id: 3,
    section: 'library',
    entry_title: 'Owner manual',
    entry_date: null,
    file_name: 'manual.pdf',
    mime_type: 'application/pdf',
    size_bytes: 204800,
  },
  {
    kind: 'attachment',
    id: 1,
    section: 'service_logs',
    entry_title: 'Oil change',
    entry_date: '2026-05-02',
    file_name: 'invoice.pdf',
    mime_type: 'application/pdf',
    size_bytes: 12000,
  },
  {
    kind: 'attachment',
    id: 9,
    section: 'future_section',
    entry_title: 'Extra',
    entry_date: null,
    file_name: 'extra.pdf',
    mime_type: 'application/pdf',
    size_bytes: 500,
  },
];

describe('exportHandover', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('groupHandoverDocuments', () => {
    it('groups documents in canonical section order and appends unknown sections', () => {
      const groups = groupHandoverDocuments(sampleDocs);
      expect(groups.map((g) => g.key)).toEqual([
        'service_logs',
        'library',
        'future_section',
      ]);
      expect(groups[0]?.labelKey).toBe('vehicles.logbook');
      expect(groups[1]?.labelKey).toBe('vehicles.library');
      expect(groups[2]?.labelKey).toBeNull();
    });
  });

  describe('buildHandoverExportUrl', () => {
    it('builds default handover URL without document IDs', () => {
      expect(
        buildHandoverExportUrl({
          serverUrl: 'https://torq.example.com/',
          vehicleId: 4,
        }),
      ).toBe(
        'https://torq.example.com/api/v1/vehicles/4/handover?include_costs=true&include_notes=true&include_photo=false',
      );
    });

    it('includes export options, attachment_ids, library_document_ids, and lang', () => {
      expect(
        buildHandoverExportUrl({
          serverUrl: 'https://torq.example.com',
          vehicleId: 4,
          includeCosts: false,
          includeNotes: true,
          includePhoto: true,
          attachmentIds: [2, 1],
          libraryDocumentIds: [3],
          language: 'de',
        }),
      ).toBe(
        'https://torq.example.com/api/v1/vehicles/4/handover?include_costs=false&include_notes=true&include_photo=true&attachment_ids=2%2C1&library_document_ids=3&lang=de',
      );
    });
  });

  describe('exportHandoverPackage', () => {
    it('downloads the handover ZIP with auth and language headers and opens share sheet', async () => {
      await exportHandoverPackage({
        serverUrl: 'https://torq.example.com/',
        token: 'secret-token',
        userAgent: 'torq/1.9.0 (Android 15; Pixel 8)',
        vehicleId: 4,
        vehicleSlug: 'golf-gti',
        includeCosts: true,
        includeNotes: false,
        includePhoto: true,
        attachmentIds: [1],
        libraryDocumentIds: [3],
        language: 'ca',
      });

      expect(File.downloadFileAsync).toHaveBeenCalledWith(
        'https://torq.example.com/api/v1/vehicles/4/handover?include_costs=true&include_notes=false&include_photo=true&attachment_ids=1&library_document_ids=3&lang=ca',
        { uri: 'file:///cache/torq-golf-gti-handover.zip' },
        {
          idempotent: true,
          headers: {
            Authorization: 'Bearer secret-token',
            'User-Agent': 'torq/1.9.0 (Android 15; Pixel 8)',
            'Accept-Language': 'ca',
          },
        },
      );
      expect(Sharing.shareAsync).toHaveBeenCalledWith(
        'file:///cache/torq-golf-gti-handover.zip',
        {
          mimeType: 'application/zip',
          dialogTitle: 'torq-golf-gti-handover.zip',
        },
      );
    });

    it('throws SHARING_UNAVAILABLE when sharing is not available', async () => {
      (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
      await expect(
        exportHandoverPackage({
          serverUrl: 'https://torq.example.com',
          token: 't',
          userAgent: 'torq/1.9.0',
          vehicleId: 4,
          vehicleSlug: 'golf-gti',
        }),
      ).rejects.toThrow('SHARING_UNAVAILABLE');
    });
  });
});
