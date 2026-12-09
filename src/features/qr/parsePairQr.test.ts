import { parsePairQr } from './parsePairQr';

describe('parsePairQr', () => {
  it('parses a valid HTTPS pairing QR code', () => {
    const result = parsePairQr(
      'torq://pair?server=https%3A%2F%2Ftorq.example.com&code=abc123XYZ',
    );
    expect(result).toEqual({
      ok: true,
      serverUrl: 'https://torq.example.com',
      code: 'abc123XYZ',
    });
  });

  it('parses a valid LAN HTTP pairing QR code with port', () => {
    const result = parsePairQr(
      'torq://pair?server=http%3A%2F%2F192.168.1.50%3A8080&code=pair-token-99',
    );
    expect(result).toEqual({
      ok: true,
      serverUrl: 'http://192.168.1.50:8080',
      code: 'pair-token-99',
    });
  });

  it('rejects non-torq URLs or vehicle QR codes', () => {
    expect(parsePairQr('https://torq.example.com/vehicles/42')).toEqual({ ok: false });
    expect(parsePairQr('torq://vehicle/42')).toEqual({ ok: false });
    expect(parsePairQr('torq://pair?server=https%3A%2F%2Ftorq.example.com')).toEqual({
      ok: false,
    });
    expect(parsePairQr('torq://pair?code=abc123')).toEqual({ ok: false });
    expect(parsePairQr('torq://pair?server=javascript%3Aalert(1)&code=abc')).toEqual({
      ok: false,
    });
    expect(parsePairQr('not a url')).toEqual({ ok: false });
  });
});
