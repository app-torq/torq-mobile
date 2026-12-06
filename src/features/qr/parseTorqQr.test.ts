import { parseTorqQr } from './parseTorqQr';

describe('parseTorqQr', () => {
  const server = 'https://demo.torq-app.tech';

  it('parses a vehicle QR URL for the connected server', () => {
    expect(parseTorqQr('https://demo.torq-app.tech/vehicles/42', server)).toEqual({
      kind: 'vehicle',
      vehicleId: 42,
    });
    expect(parseTorqQr('https://demo.torq-app.tech/vehicles/7/', server)).toEqual({
      kind: 'vehicle',
      vehicleId: 7,
    });
  });

  it('supports subpath deployments', () => {
    expect(parseTorqQr('https://home.lan/torq/vehicles/12', 'https://home.lan/torq')).toEqual({
      kind: 'vehicle',
      vehicleId: 12,
    });
  });

  it('parses a public share link QR URL', () => {
    const url = 'https://demo.torq-app.tech/s/abcDEF123456_xyz';
    expect(parseTorqQr(url, server)).toEqual({
      kind: 'share',
      url,
      token: 'abcDEF123456_xyz',
    });
  });

  it('flags a valid torq QR code belonging to a different server', () => {
    expect(parseTorqQr('https://other.example.com/vehicles/5', server)).toEqual({
      kind: 'wrong_server',
      origin: 'https://other.example.com',
    });
  });

  it('rejects non-URLs and unrelated URLs', () => {
    expect(parseTorqQr('not a url', server)).toEqual({ kind: 'invalid' });
    expect(parseTorqQr('https://demo.torq-app.tech/settings', server)).toEqual({
      kind: 'invalid',
    });
    expect(parseTorqQr('otpauth://totp/torq:demo?secret=ABC', server)).toEqual({
      kind: 'invalid',
    });
  });
});
