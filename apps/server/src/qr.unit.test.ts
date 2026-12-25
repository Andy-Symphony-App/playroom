import { describe, expect, it } from 'vitest';
import { createQrDataUrl, createQrPng, decodeQrDataUrl, decodeQrPng } from './qr.js';

describe('QR codes', () => {
  it('decodes a generated player joining QR to the exact URL', async () => {
    const url = 'http://192.168.10.20:7420/play';
    const png = await createQrPng(url);
    expect(decodeQrPng(png)).toBe(url);
  });

  it('decodes a generated connection-test QR to the public diagnostic route', async () => {
    const url = 'http://192.168.10.20:7420/connect-test';
    const dataUrl = await createQrDataUrl(url);
    expect(decodeQrDataUrl(dataUrl)).toBe(url);
  });

  it('regenerates a different payload when the advertised URL changes', async () => {
    const first = await createQrPng('http://192.168.10.20:7420/play');
    const second = await createQrPng('http://192.168.10.44:7420/play');
    expect(decodeQrPng(first)).toBe('http://192.168.10.20:7420/play');
    expect(decodeQrPng(second)).toBe('http://192.168.10.44:7420/play');
    expect(first.equals(second)).toBe(false);
  });
});
