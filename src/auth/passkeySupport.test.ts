import { canUsePasskeys, canUseQrPairing } from './passkeySupport';

describe('canUsePasskeys', () => {
  it('returns true when native supported, api_version >= 30, and HTTPS', () => {
    expect(
      canUsePasskeys({
        apiVersion: 30,
        serverUrl: 'https://torq.example.com',
        nativeSupported: true,
      }),
    ).toBe(true);
  });

  it('returns false when native platform is unsupported (e.g. Android <= 13)', () => {
    expect(
      canUsePasskeys({
        apiVersion: 30,
        serverUrl: 'https://torq.example.com',
        nativeSupported: false,
      }),
    ).toBe(false);
  });

  it('returns false when server api_version is below 30', () => {
    expect(
      canUsePasskeys({
        apiVersion: 29,
        serverUrl: 'https://torq.example.com',
        nativeSupported: true,
      }),
    ).toBe(false);
  });

  it('returns false for HTTP LAN servers', () => {
    expect(
      canUsePasskeys({
        apiVersion: 30,
        serverUrl: 'http://192.168.1.50:8080',
        nativeSupported: true,
      }),
    ).toBe(false);
  });
});

describe('canUseQrPairing', () => {
  it('returns true for api_version >= 30 or unknown', () => {
    expect(canUseQrPairing(30)).toBe(true);
    expect(canUseQrPairing(31)).toBe(true);
    expect(canUseQrPairing(undefined)).toBe(true);
  });

  it('returns false for api_version < 30', () => {
    expect(canUseQrPairing(29)).toBe(false);
    expect(canUseQrPairing(1)).toBe(false);
  });
});
