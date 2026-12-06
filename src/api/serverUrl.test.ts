import { isLocalHost, normalizeServerUrl } from './serverUrl';

describe('isLocalHost', () => {
  it('recognizes loopback, emulator host, RFC 1918, Tailscale, and local suffixes', () => {
    expect(isLocalHost('localhost')).toBe(true);
    expect(isLocalHost('127.0.0.1')).toBe(true);
    expect(isLocalHost('10.0.2.2')).toBe(true);
    expect(isLocalHost('192.168.1.42')).toBe(true);
    expect(isLocalHost('172.16.0.5')).toBe(true);
    expect(isLocalHost('172.31.255.1')).toBe(true);
    expect(isLocalHost('100.64.0.1')).toBe(true);
    expect(isLocalHost('torq.local')).toBe(true);
    expect(isLocalHost('garage.lan')).toBe(true);
    expect(isLocalHost('torq.home.arpa')).toBe(true);
    expect(isLocalHost('nas.fritz.box')).toBe(true);
  });

  it('rejects public hosts and out-of-range private IPs', () => {
    expect(isLocalHost('demo.torq-app.tech')).toBe(false);
    expect(isLocalHost('172.32.0.1')).toBe(false);
    expect(isLocalHost('8.8.8.8')).toBe(false);
  });
});

describe('normalizeServerUrl', () => {
  it('assumes https:// when no scheme is provided and trims slashes and /api/v1', () => {
    expect(normalizeServerUrl('demo.torq-app.tech')).toEqual({
      ok: true,
      url: 'https://demo.torq-app.tech',
      isLocal: false,
    });
    expect(normalizeServerUrl('  https://garage.example.com/torq/api/v1/  ')).toEqual({
      ok: true,
      url: 'https://garage.example.com/torq',
      isLocal: false,
    });
  });

  it('permits http:// for local and private addresses', () => {
    expect(normalizeServerUrl('http://10.0.2.2:8080/')).toEqual({
      ok: true,
      url: 'http://10.0.2.2:8080',
      isLocal: true,
    });
    expect(normalizeServerUrl('http://192.168.1.50:8080')).toEqual({
      ok: true,
      url: 'http://192.168.1.50:8080',
      isLocal: true,
    });
  });

  it('rejects http:// for public hosts', () => {
    expect(normalizeServerUrl('http://demo.torq-app.tech')).toEqual({
      ok: false,
      reason: 'https_required',
    });
  });

  it('rejects empty and malformed URLs', () => {
    expect(normalizeServerUrl('   ')).toEqual({ ok: false, reason: 'empty' });
    expect(normalizeServerUrl('ftp://demo.torq-app.tech')).toEqual({
      ok: false,
      reason: 'invalid',
    });
  });
});
