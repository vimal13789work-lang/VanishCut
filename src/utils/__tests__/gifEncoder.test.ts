import { describe, it, expect } from 'vitest';
import { createZipBlob, encodeCanvasFramesToGif } from '../gifEncoder';

describe('gifEncoder & offline zip bundler', () => {
  it('encodes synthetic RGB frame buffers into a valid GIF89a Blob', async () => {
    const width = 4;
    const height = 4;
    const frameA = new Uint8ClampedArray(width * height * 4);
    const frameB = new Uint8ClampedArray(width * height * 4);

    for (let i = 0; i < frameA.length; i += 4) {
      frameA[i] = 255;
      frameA[i + 1] = 0;
      frameA[i + 2] = 0;
      frameA[i + 3] = 255;

      frameB[i] = 0;
      frameB[i + 1] = 128;
      frameB[i + 2] = 255;
      frameB[i + 3] = 255;
    }

    const blob = encodeCanvasFramesToGif(
      [
        { data: frameA, width, height } as ImageData,
        { data: frameB, width, height } as ImageData,
      ],
      width,
      height,
      8
    );

    expect(blob.type).toBe('image/gif');
    const bytes = new Uint8Array(await blob.arrayBuffer());
    const header = String.fromCharCode(...bytes.slice(0, 6));
    expect(header).toBe('GIF89a');
    expect(bytes[bytes.length - 1]).toBe(0x3b);
  });

  it('packages multiple Blobs into a STORE-method ZIP archive with valid PK signatures', async () => {
    const f1 = new Blob(['clip-part-one-data'], { type: 'text/plain' });
    const f2 = new Blob(['clip-part-two-data'], { type: 'text/plain' });

    const zip = await createZipBlob([
      { filename: 'part_1.webm', blob: f1 },
      { filename: 'part_2.webm', blob: f2 },
    ]);

    expect(zip.type).toBe('application/zip');
    const bytes = new Uint8Array(await zip.arrayBuffer());
    const view = new DataView(bytes.buffer);

    // Local file header magic PK\x03\x04
    expect(view.getUint32(0, true)).toBe(0x04034b50);
    // End of Central Directory magic PK\x05\x06 sits inside last 22 bytes
    expect(view.getUint32(bytes.length - 22, true)).toBe(0x06054b50);
    expect(view.getUint16(bytes.length - 12, true)).toBe(2);
  });
});
