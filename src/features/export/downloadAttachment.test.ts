import { File } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

import {
  downloadAndShareAttachment,
  formatFileSize,
  isInlineImageMime,
  isZipAttachment,
  sanitizeAttachmentFilename,
} from './downloadAttachment';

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

describe('downloadAttachment helpers', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  it('classifies inline images vs downloadable files including ZIP and HEIC', () => {
    expect(isInlineImageMime('image/jpeg')).toBe(true);
    expect(isInlineImageMime('image/png')).toBe(true);
    expect(isInlineImageMime('image/webp')).toBe(true);
    expect(isInlineImageMime('image/heic')).toBe(false);
    expect(isInlineImageMime('image/heif')).toBe(false);
    expect(isInlineImageMime('application/pdf')).toBe(false);
    expect(isInlineImageMime('application/zip')).toBe(false);
  });

  it('detects ZIP attachments by mime type or extension', () => {
    expect(isZipAttachment('application/zip', 'manual.bin')).toBe(true);
    expect(isZipAttachment('application/x-zip-compressed')).toBe(true);
    expect(isZipAttachment('application/octet-stream', 'wiring-diagrams.ZIP')).toBe(true);
    expect(isZipAttachment('application/pdf', 'manual.pdf')).toBe(false);
  });

  it('sanitizes filenames safely and falls back when empty', () => {
    expect(sanitizeAttachmentFilename('../../wiring diagrams.zip', 12, 'application/zip')).toBe(
      'wiring_diagrams.zip',
    );
    expect(sanitizeAttachmentFilename('...', 42, 'application/zip')).toBe('attachment-42.zip');
    expect(sanitizeAttachmentFilename('', 7, 'application/pdf')).toBe('attachment-7.pdf');
  });

  it('formats file sizes cleanly', () => {
    expect(formatFileSize(512)).toBe('512 B');
    expect(formatFileSize(2048)).toBe('2.0 KB');
    expect(formatFileSize(15360)).toBe('15 KB');
    expect(formatFileSize(2.5 * 1024 * 1024)).toBe('2.5 MB');
  });

  it('downloads with auth headers and opens the native share sheet', async () => {
    await downloadAndShareAttachment({
      serverUrl: 'https://torq.example.com/',
      token: 'secret-token',
      userAgent: 'torq/1.0.1 (Android 15; Pixel 8)',
      path: '/api/v1/attachments/99',
      attachmentId: 99,
      originalName: 'torque-charts.zip',
      mimeType: 'application/zip',
    });

    expect(File.downloadFileAsync).toHaveBeenCalledWith(
      'https://torq.example.com/api/v1/attachments/99',
      { uri: 'file:///cache/torque-charts.zip' },
      {
        idempotent: true,
        headers: {
          Authorization: 'Bearer secret-token',
          'User-Agent': 'torq/1.0.1 (Android 15; Pixel 8)',
        },
      },
    );
    expect(Sharing.shareAsync).toHaveBeenCalledWith('file:///cache/torque-charts.zip', {
      mimeType: 'application/zip',
      dialogTitle: 'torque-charts.zip',
    });
  });

  it('throws when sharing is unavailable', async () => {
    (Sharing.isAvailableAsync as jest.Mock).mockResolvedValueOnce(false);
    await expect(
      downloadAndShareAttachment({
        serverUrl: 'https://torq.example.com',
        token: 't',
        userAgent: 'torq/1.0.1',
        path: '/api/v1/attachments/1',
        attachmentId: 1,
        originalName: 'docs.zip',
        mimeType: 'application/zip',
      }),
    ).rejects.toThrow('SHARING_UNAVAILABLE');
  });
});
