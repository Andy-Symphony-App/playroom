import jsQR from 'jsqr';
import { PNG } from 'pngjs';
import QRCode from 'qrcode';

const QR_OPTIONS = {
  errorCorrectionLevel: 'M' as const,
  margin: 1,
  width: 512,
  color: {
    dark: '#0b0c10',
    light: '#f4efe4',
  },
};

export async function createQrDataUrl(value: string): Promise<string> {
  return QRCode.toDataURL(value, QR_OPTIONS);
}

export async function createQrPng(value: string): Promise<Buffer> {
  return QRCode.toBuffer(value, { ...QR_OPTIONS, type: 'png' });
}

export function decodeQrPng(pngBuffer: Buffer): string | null {
  const png = PNG.sync.read(pngBuffer);
  const result = jsQR(new Uint8ClampedArray(png.data), png.width, png.height);
  return result?.data ?? null;
}

export function decodeQrDataUrl(dataUrl: string): string | null {
  const encoded = dataUrl.split(',')[1];
  if (!encoded) {
    return null;
  }
  return decodeQrPng(Buffer.from(encoded, 'base64'));
}
