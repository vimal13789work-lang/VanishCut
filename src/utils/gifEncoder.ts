/**
 * Offline Pure TypeScript Animated GIF Encoder (Quantized 256-Color Palette + LZW)
 * and Uncompressed ZIP Archive Builder for multi-clip Split Downloads.
 */

function writeString(buf: number[], str: string) {
  for (let i = 0; i < str.length; i++) {
    buf.push(str.charCodeAt(i) & 0xff);
  }
}

function writeShort(buf: number[], val: number) {
  buf.push(val & 0xff, (val >> 8) & 0xff);
}

/**
 * Builds a uniform 6x6x6 RGB color cube + 40 grayscale shades = 256 palette entries
 * for super-fast mobile-friendly offline GIF quantization without stalling the UI thread.
 */
function buildWebSafe256Palette(): { palette: Uint8Array; mapRgb: (r: number, g: number, b: number) => number } {
  const palette = new Uint8Array(256 * 3);
  let idx = 0;
  for (let r = 0; r < 6; r++) {
    for (let g = 0; g < 6; g++) {
      for (let b = 0; b < 6; b++) {
        palette[idx++] = r * 51;
        palette[idx++] = g * 51;
        palette[idx++] = b * 51;
      }
    }
  }
  for (let i = 0; i < 40; i++) {
    const gray = Math.round((i / 39) * 255);
    palette[idx++] = gray;
    palette[idx++] = gray;
    palette[idx++] = gray;
  }

  const mapRgb = (r: number, g: number, b: number): number => {
    const ri = Math.round(r / 51);
    const gi = Math.round(g / 51);
    const bi = Math.round(b / 51);
    return ri * 36 + gi * 6 + bi;
  };

  return { palette, mapRgb };
}

function lzwEncode(indices: Uint8Array, minCodeSize: number): number[] {
  const clearCode = 1 << minCodeSize;
  const eofCode = clearCode + 1;

  const outBytes: number[] = [];
  let bitBuffer = 0;
  let bitCount = 0;

  const pushBits = (code: number, size: number) => {
    bitBuffer |= code << bitCount;
    bitCount += size;
    while (bitCount >= 8) {
      outBytes.push(bitBuffer & 0xff);
      bitBuffer >>= 8;
      bitCount -= 8;
    }
  };

  let codeSize = minCodeSize + 1;
  let nextCode = eofCode + 1;
  const maxTableSize = 4096;
  let dict = new Map<number, number>();

  const resetTable = () => {
    dict.clear();
    codeSize = minCodeSize + 1;
    nextCode = eofCode + 1;
  };

  pushBits(clearCode, codeSize);
  let prefix = indices[0];

  for (let i = 1; i < indices.length; i++) {
    const k = indices[i];
    const key = (prefix << 12) | k;
    const found = dict.get(key);

    if (found !== undefined) {
      prefix = found;
    } else {
      pushBits(prefix, codeSize);
      if (nextCode < maxTableSize) {
        dict.set(key, nextCode++);
        if (nextCode > (1 << codeSize) && codeSize < 12) {
          codeSize++;
        }
      } else {
        pushBits(clearCode, codeSize);
        resetTable();
      }
      prefix = k;
    }
  }

  pushBits(prefix, codeSize);
  pushBits(eofCode, codeSize);
  if (bitCount > 0) {
    outBytes.push(bitBuffer & 0xff);
  }

  return outBytes;
}

export function encodeCanvasFramesToGif(
  frames: ImageData[],
  width: number,
  height: number,
  delayCentisecs: number = 7
): Blob {
  const bytes: number[] = [];
  const { palette, mapRgb } = buildWebSafe256Palette();

  // Header GIF89a
  writeString(bytes, 'GIF89a');
  writeShort(bytes, width);
  writeShort(bytes, height);
  // Global Color Table flag (1), color res (7), sort (0), size (7 -> 256)
  bytes.push(0xf7, 0x00, 0x00);

  // Global Color Table (256 * 3)
  for (let i = 0; i < palette.length; i++) {
    bytes.push(palette[i]);
  }

  // Netscape 2.0 Infinite Loop Application Extension
  bytes.push(0x21, 0xff, 0x0b);
  writeString(bytes, 'NETSCAPE2.0');
  bytes.push(0x03, 0x01, 0x00, 0x00, 0x00);

  for (const frame of frames) {
    // Graphic Control Extension
    bytes.push(0x21, 0xf9, 0x04, 0x04);
    writeShort(bytes, delayCentisecs);
    bytes.push(0x00, 0x00);

    // Image Descriptor
    bytes.push(0x2c);
    writeShort(bytes, 0);
    writeShort(bytes, 0);
    writeShort(bytes, width);
    writeShort(bytes, height);
    bytes.push(0x00);

    // Quantize pixels
    const data = frame.data;
    const indices = new Uint8Array(width * height);
    for (let p = 0, q = 0; p < data.length; p += 4, q++) {
      indices[q] = mapRgb(data[p], data[p + 1], data[p + 2]);
    }

    const minCodeSize = 8;
    bytes.push(minCodeSize);
    const lzw = lzwEncode(indices, minCodeSize);

    // Write 255-byte sub-blocks
    for (let offset = 0; offset < lzw.length; offset += 255) {
      const sliceLen = Math.min(255, lzw.length - offset);
      bytes.push(sliceLen);
      for (let j = 0; j < sliceLen; j++) {
        bytes.push(lzw[offset + j]);
      }
    }
    bytes.push(0x00); // Block terminator
  }

  bytes.push(0x3b); // Trailer
  return new Blob([new Uint8Array(bytes)], { type: 'image/gif' });
}

/**
 * Minimal CRC32 + Uncompressed ZIP Archive Builder (STORE method 0)
 * so users can download all split video segments inside one instant .zip file offline.
 */
function crc32(data: Uint8Array): number {
  let crc = 0xffffffff;
  for (let i = 0; i < data.length; i++) {
    crc ^= data[i];
    for (let j = 0; j < 8; j++) {
      crc = (crc >>> 1) ^ (crc & 1 ? 0xedb88320 : 0);
    }
  }
  return (crc ^ 0xffffffff) >>> 0;
}

export async function createZipBlob(
  files: Array<{ filename: string; blob: Blob }>
): Promise<Blob> {
  const localParts: Uint8Array[] = [];
  const centralParts: Uint8Array[] = [];
  let offset = 0;
  const encoder = new TextEncoder();

  for (const file of files) {
    const data = new Uint8Array(await file.blob.arrayBuffer());
    const nameBytes = encoder.encode(file.filename);
    const crc = crc32(data);
    const size = data.length;

    // Local File Header (30 bytes + name)
    const lh = new Uint8Array(30 + nameBytes.length);
    const lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true);
    lv.setUint16(4, 20, true);
    lv.setUint16(6, 0x0800, true); // UTF-8
    lv.setUint16(8, 0, true); // STORE
    lv.setUint16(10, 0, true);
    lv.setUint16(12, 0, true);
    lv.setUint32(14, crc, true);
    lv.setUint32(18, size, true);
    lv.setUint32(22, size, true);
    lv.setUint16(26, nameBytes.length, true);
    lv.setUint16(28, 0, true);
    lh.set(nameBytes, 30);

    localParts.push(lh, data);

    // Central Directory Header (46 bytes + name)
    const ch = new Uint8Array(46 + nameBytes.length);
    const cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true);
    cv.setUint16(4, 20, true);
    cv.setUint16(6, 20, true);
    cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true);
    cv.setUint16(12, 0, true);
    cv.setUint16(14, 0, true);
    cv.setUint32(16, crc, true);
    cv.setUint32(20, size, true);
    cv.setUint32(24, size, true);
    cv.setUint16(28, nameBytes.length, true);
    cv.setUint16(30, 0, true);
    cv.setUint16(32, 0, true);
    cv.setUint16(34, 0, true);
    cv.setUint16(36, 0, true);
    cv.setUint32(38, 0, true);
    cv.setUint32(42, offset, true);
    ch.set(nameBytes, 46);

    centralParts.push(ch);
    offset += lh.length + data.length;
  }

  let centralSize = 0;
  for (const part of centralParts) centralSize += part.length;

  const eocd = new Uint8Array(22);
  const ev = new DataView(eocd.buffer);
  ev.setUint32(0, 0x06054b50, true);
  ev.setUint16(4, 0, true);
  ev.setUint16(6, 0, true);
  ev.setUint16(8, files.length, true);
  ev.setUint16(10, files.length, true);
  ev.setUint32(12, centralSize, true);
  ev.setUint32(16, offset, true);
  ev.setUint16(20, 0, true);

  return new Blob([...localParts, ...centralParts, eocd] as BlobPart[], { type: 'application/zip' });
}
