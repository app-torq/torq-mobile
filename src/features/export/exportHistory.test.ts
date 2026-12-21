import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import {
  buildHistoryExportUrl,
  exportVehicleHistory,
  HISTORY_PDF_PHOTO_MIN_API_VERSION,
  slugifyVehicleName,
} from './exportHistory';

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

describe('exportHistory', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  describe('buildHistoryExportUrl', () => {
    it('builds standard URLs without include_photo by default', () => {
      expect(
        buildHistoryExportUrl({
          serverUrl: 'https://torq.example.com/',
          vehicleId: 7,
          format: 'pdf',
        }),
      ).toBe('https://torq.example.com/api/v1/vehicles/7/history?format=pdf&download=1');
    });

    it('appends include_photo=1 for pdf when enabled and api_version >= 32', () => {
      expect(
        buildHistoryExportUrl({
          serverUrl: 'https://torq.example.com',
          vehicleId: 7,
          format: 'pdf',
          includePhoto: true,
          apiVersion: HISTORY_PDF_PHOTO_MIN_API_VERSION,
        }),
      ).toBe(
        'https://torq.example.com/api/v1/vehicles/7/history?format=pdf&download=1&include_photo=1',
      );
    });

    it('omits include_photo when api_version is below 32', () => {
      expect(
        buildHistoryExportUrl({
          serverUrl: 'https://torq.example.com',
          vehicleId: 7,
          format: 'pdf',
          includePhoto: true,
          apiVersion: HISTORY_PDF_PHOTO_MIN_API_VERSION - 1,
        }),
      ).toBe('https://torq.example.com/api/v1/vehicles/7/history?format=pdf&download=1');
    });

    it('omits include_photo for csv and json even when enabled', () => {
      expect(
        buildHistoryExportUrl({
          serverUrl: 'https://torq.example.com',
          vehicleId: 7,
          format: 'csv',
          includePhoto: true,
          apiVersion: 36,
        }),
      ).toBe('https://torq.example.com/api/v1/vehicles/7/history?format=csv&download=1');

      expect(
        buildHistoryExportUrl({
          serverUrl: 'https://torq.example.com',
          vehicleId: 7,
          format: 'json',
          includePhoto: true,
          apiVersion: 36,
        }),
      ).toBe('https://torq.example.com/api/v1/vehicles/7/history?format=json&download=1');
    });

    it('omits include_photo for pdf when disabled', () => {
      expect(
        buildHistoryExportUrl({
          serverUrl: 'https://torq.example.com',
          vehicleId: 7,
          format: 'pdf',
          includePhoto: false,
          apiVersion: 36,
        }),
      ).toBe('https://torq.example.com/api/v1/vehicles/7/history?format=pdf&download=1');
    });
  });

  describe('slugifyVehicleName', () => {
    it('normalizes vehicle names and falls back to vehicle', () => {
      expect(slugifyVehicleName('BMW E46 330i — Touring')).toBe('bmw-e46-330i-touring');
      expect(slugifyVehicleName('!!!')).toBe('vehicle');
    });
  });

  describe('exportVehicleHistory', () => {
    it('downloads PDF with include_photo=1 and opens the native share sheet', async () => {
      await exportVehicleHistory({
        serverUrl: 'https://torq.example.com/',
        token: 'secret-token',
        userAgent: 'torq/1.7.0 (Android 15; Pixel 8)',
        vehicleId: 7,
        vehicleSlug: 'bmw-e46',
        format: 'pdf',
        includePhoto: true,
        apiVersion: 32,
      });

      expect(File.downloadFileAsync).toHaveBeenCalledWith(
        'https://torq.example.com/api/v1/vehicles/7/history?format=pdf&download=1&include_photo=1',
        { uri: 'file:///cache/torq-bmw-e46-history.pdf' },
        {
          idempotent: true,
          headers: {
            Authorization: 'Bearer secret-token',
            'User-Agent': 'torq/1.7.0 (Android 15; Pixel 8)',
          },
        },
      );
      expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/torq-bmw-e46-history.pdf', {
        mimeType: 'application/pdf',
        dialogTitle: 'torq-bmw-e46-history.pdf',
      });
    });

    it('sends Accept-Language when language is provided', async () => {
      await exportVehicleHistory({
        serverUrl: 'https://torq.example.com/',
        token: 'secret-token',
        userAgent: 'torq/1.8.0 (Android 15; Pixel 8)',
        vehicleId: 7,
        vehicleSlug: 'bmw-e46',
        format: 'pdf',
        language: 'ca',
      });

      expect(File.downloadFileAsync).toHaveBeenCalledWith(
        'https://torq.example.com/api/v1/vehicles/7/history?format=pdf&download=1',
        { uri: 'file:///cache/torq-bmw-e46-history.pdf' },
        {
          idempotent: true,
          headers: {
            Authorization: 'Bearer secret-token',
            'User-Agent': 'torq/1.8.0 (Android 15; Pixel 8)',
            'Accept-Language': 'ca',
          },
        },
      );
    });

    it('throws when sharing is unavailable', async () => {
      (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
      await expect(
        exportVehicleHistory({
          serverUrl: 'https://torq.example.com',
          token: 't',
          userAgent: 'torq/1.7.0',
          vehicleId: 7,
          vehicleSlug: 'bmw-e46',
          format: 'pdf',
        }),
      ).rejects.toThrow('SHARING_UNAVAILABLE');
    });
  });
});
