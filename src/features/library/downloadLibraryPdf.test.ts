import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import {
  downloadAndShareLibraryPdf,
  sanitizeLibraryPdfFilename,
} from './downloadLibraryPdf';

jest.mock('expo-file-system', () => ({
  File: Object.assign(
    jest.fn().mockImplementation((_dir: string, name: string) => ({
      uri: `file:///cache/${name}`,
    })),
    {
      downloadFileAsync: jest.fn(),
    },
  ),
  Paths: { cache: 'file:///cache' },
}));

jest.mock('expo-sharing', () => ({
  isAvailableAsync: jest.fn(),
  shareAsync: jest.fn(),
}));

describe('downloadAndShareLibraryPdf', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('sanitizes filenames and preserves .pdf extension', () => {
    expect(sanitizeLibraryPdfFilename('folder/Wiring Diagram.pdf', 5)).toBe(
      'Wiring_Diagram.pdf',
    );
    expect(sanitizeLibraryPdfFilename('Manual', 5)).toBe('Manual.pdf');
    expect(sanitizeLibraryPdfFilename('...', 5)).toBe('document-5.pdf');
  });

  it('downloads authenticated PDF and opens native share sheet', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(true);
    (File.downloadFileAsync as jest.Mock).mockResolvedValue({
      uri: 'file:///cache/Wiring_Diagram.pdf',
    });

    await downloadAndShareLibraryPdf({
      serverUrl: 'https://torq.example.com/',
      token: 'secret',
      userAgent: 'torq/1.6.2',
      documentId: 12,
      fileName: 'Wiring Diagram.pdf',
    });

    expect(File.downloadFileAsync).toHaveBeenCalledWith(
      'https://torq.example.com/api/v1/library/documents/12/file?download=1',
      expect.anything(),
      expect.objectContaining({
        idempotent: true,
        headers: {
          Authorization: 'Bearer secret',
          'User-Agent': 'torq/1.6.2',
        },
      }),
    );
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/Wiring_Diagram.pdf', {
      mimeType: 'application/pdf',
      dialogTitle: 'Wiring_Diagram.pdf',
    });
  });

  it('throws SHARING_UNAVAILABLE when native sharing is unavailable', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValue(false);

    await expect(
      downloadAndShareLibraryPdf({
        serverUrl: 'https://torq.example.com',
        token: 'secret',
        userAgent: 'torq/1.6.2',
        documentId: 12,
        fileName: 'manual.pdf',
      }),
    ).rejects.toThrow('SHARING_UNAVAILABLE');
  });
});
