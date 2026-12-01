(function (root, factory) {
  "use strict";
  if (typeof module === "object" && module.exports) {
    module.exports = factory();
  } else {
    root.FullBleedQRExporter = factory();
  }
})(typeof globalThis !== "undefined" ? globalThis : this, function () {
  "use strict";

  const DEFAULT_FG = "#111111";
  const DEFAULT_BG = "#FFFFFF";
  const TRANSPARENT_RGBA = [0, 0, 0, 0];
  const PNG_SIGNATURE = new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]);

  const CRC_TABLE = (function () {
    const table = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) {
        c = (c & 1) !== 0 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
      }
      table[n] = c >>> 0;
    }
    return table;
  })();

  function crc32(bytes) {
    let c = 0xffffffff;
    for (let i = 0; i < bytes.length; i++) {
      c = CRC_TABLE[(c ^ bytes[i]) & 0xff] ^ (c >>> 8);
    }
    return (c ^ 0xffffffff) >>> 0;
  }

  function parseHexColor(hex, alpha = 255) {
    if (typeof hex !== "string") {
      throw new Error("Color must be a hex string");
    }
    const clean = hex.trim().replace(/^#/, "");
    let r, g, b;
    if (/^[0-9a-fA-F]{3}$/.test(clean)) {
      r = parseInt(clean[0] + clean[0], 16);
      g = parseInt(clean[1] + clean[1], 16);
      b = parseInt(clean[2] + clean[2], 16);
    } else if (/^[0-9a-fA-F]{6}$/.test(clean)) {
      r = parseInt(clean.slice(0, 2), 16);
      g = parseInt(clean.slice(2, 4), 16);
      b = parseInt(clean.slice(4, 6), 16);
    } else {
      throw new Error("Unsupported hex color: " + hex);
    }
    const clampedAlpha = Math.max(0, Math.min(255, Math.round(alpha)));
    return [r, g, b, clampedAlpha];
  }

  function sanitizeBaseFilename(rawName) {
    if (typeof rawName !== "string") return "dobm-qr-code";
    const cleaned = rawName
      .trim()
      .replace(/[\\/:*?"<>|]/g, "-")
      .replace(/\.(png|svg|webp)$/i, "")
      .trim();
    return cleaned || "dobm-qr-code";
  }

  function createQRMatrix(text, errorCorrection = "M", qrcodeFactory) {
    const factory = qrcodeFactory || (typeof globalThis !== "undefined" ? globalThis.qrcode : null);
    if (typeof factory !== "function") {
      throw new Error("qrcode factory is not available");
    }
    const bytes = new TextEncoder().encode(String(text));
    let binary = "";
    for (let i = 0; i < bytes.length; i++) {
      binary += String.fromCharCode(bytes[i]);
    }
    const qr = factory(0, errorCorrection);
    qr.addData(binary, "Byte");
    qr.make();
    return qr;
  }

  function computeExportLayout(moduleCount, targetSize = 1200) {
    if (!Number.isFinite(moduleCount) || moduleCount <= 0) {
      throw new Error("moduleCount must be a positive number");
    }
    const n = Math.floor(moduleCount);
    const parsedTarget = Number.isFinite(Number(targetSize)) ? Math.round(Number(targetSize)) : 1200;
    const clampedTarget = Math.max(64, Math.min(8192, parsedTarget));
    const cellSize = Math.max(1, Math.ceil(clampedTarget / n));
    const size = n * cellSize;
    return {
      moduleCount: n,
      cellSize,
      size,
      width: size,
      height: size,
      quietZone: 0,
      aspectRatio: "1:1"
    };
  }

  function resolvePalette(options = {}) {
    const fgColor = options.fgColor || DEFAULT_FG;
    const bgColor = options.bgColor || DEFAULT_BG;
    const transparent = Boolean(options.transparent);
    const fgRgba = parseHexColor(fgColor, 255);
    const bgRgba = transparent ? TRANSPARENT_RGBA.slice() : parseHexColor(bgColor, 255);
    return { fgColor, bgColor, transparent, fgRgba, bgRgba };
  }

  function renderToCanvas(qr, options = {}) {
    const n = qr.getModuleCount();
    const layout = computeExportLayout(n, options.targetSize);
    const { fgColor, bgColor, transparent } = resolvePalette(options);
    const { cellSize, size } = layout;

    const canvas = options.canvas || document.createElement("canvas");
    canvas.width = size;
    canvas.height = size;

    const ctx = canvas.getContext("2d", { alpha: true });
    ctx.imageSmoothingEnabled = false;

    if (transparent) {
      ctx.clearRect(0, 0, size, size);
    } else {
      ctx.fillStyle = bgColor;
      ctx.fillRect(0, 0, size, size);
    }

    ctx.fillStyle = fgColor;
    for (let r = 0; r < n; r++) {
      for (let col = 0; col < n; col++) {
        if (qr.isDark(r, col)) {
          ctx.fillRect(col * cellSize, r * cellSize, cellSize, cellSize);
        }
      }
    }

    return { canvas, layout };
  }

  function writeUint32BE(arr, offset, value) {
    arr[offset] = (value >>> 24) & 0xff;
    arr[offset + 1] = (value >>> 16) & 0xff;
    arr[offset + 2] = (value >>> 8) & 0xff;
    arr[offset + 3] = value & 0xff;
  }

  function makePngChunk(type, data) {
    const len = data ? data.length : 0;
    const chunk = new Uint8Array(12 + len);
    writeUint32BE(chunk, 0, len);
    for (let i = 0; i < 4; i++) {
      chunk[4 + i] = type.charCodeAt(i);
    }
    if (len > 0) {
      chunk.set(data, 8);
    }
    const crc = crc32(chunk.subarray(4, 8 + len));
    writeUint32BE(chunk, 8 + len, crc);
    return chunk;
  }

  async function encodePngRgbaBytes(qr, options = {}) {
    if (typeof CompressionStream !== "function") {
      throw new Error("CompressionStream is not supported in this runtime");
    }
    const n = qr.getModuleCount();
    const layout = computeExportLayout(n, options.targetSize);
    const { fgRgba, bgRgba } = resolvePalette(options);
    const { cellSize, size } = layout;

    const cs = new CompressionStream("deflate");
    const compressedPromise = new Response(cs.readable).arrayBuffer();
    const writer = cs.writable.getWriter();

    const scanlineLen = 1 + size * 4;
    const scanline = new Uint8Array(scanlineLen);
    const rowBlock = new Uint8Array(scanlineLen * cellSize);

    for (let r = 0; r < n; r++) {
      scanline[0] = 0; // Filter type: None
      let offset = 1;
      for (let col = 0; col < n; col++) {
        const rgba = qr.isDark(r, col) ? fgRgba : bgRgba;
        const cr = rgba[0];
        const cg = rgba[1];
        const cb = rgba[2];
        const ca = rgba[3];
        for (let px = 0; px < cellSize; px++) {
          scanline[offset++] = cr;
          scanline[offset++] = cg;
          scanline[offset++] = cb;
          scanline[offset++] = ca;
        }
      }
      for (let py = 0; py < cellSize; py++) {
        rowBlock.set(scanline, py * scanlineLen);
      }
      await writer.write(rowBlock.slice());
    }

    await writer.close();
    const idatBytes = new Uint8Array(await compressedPromise);

    const ihdr = new Uint8Array(13);
    writeUint32BE(ihdr, 0, size);
    writeUint32BE(ihdr, 4, size);
    ihdr[8] = 8;  // bit depth
    ihdr[9] = 6;  // color type: RGBA
    ihdr[10] = 0; // compression method
    ihdr[11] = 0; // filter method
    ihdr[12] = 0; // interlace method

    const ihdrChunk = makePngChunk("IHDR", ihdr);
    const idatChunk = makePngChunk("IDAT", idatBytes);
    const iendChunk = makePngChunk("IEND", null);

    const totalLen = PNG_SIGNATURE.length + ihdrChunk.length + idatChunk.length + iendChunk.length;
    const png = new Uint8Array(totalLen);
    let pos = 0;
    png.set(PNG_SIGNATURE, pos); pos += PNG_SIGNATURE.length;
    png.set(ihdrChunk, pos); pos += ihdrChunk.length;
    png.set(idatChunk, pos); pos += idatChunk.length;
    png.set(iendChunk, pos);
    return png;
  }

  async function exportPngRgbaBlob(qr, options = {}) {
    if (typeof CompressionStream === "function") {
      const bytes = await encodePngRgbaBytes(qr, options);
      return new Blob([bytes], { type: "image/png" });
    }
    const { canvas } = renderToCanvas(qr, options);
    return new Promise((resolve, reject) => {
      canvas.toBlob((blob) => {
        if (blob) resolve(blob);
        else reject(new Error("PNG export failed"));
      }, "image/png");
    });
  }

  function buildSvgString(qr, options = {}) {
    const n = qr.getModuleCount();
    const layout = computeExportLayout(n, options.targetSize);
    const { fgColor, bgColor, transparent } = resolvePalette(options);
    const { size } = layout;

    const pathSegments = [];
    for (let r = 0; r < n; r++) {
      let col = 0;
      while (col < n) {
        if (!qr.isDark(r, col)) {
          col++;
          continue;
        }
        const start = col;
        while (col < n && qr.isDark(r, col)) {
          col++;
        }
        const runLen = col - start;
        pathSegments.push("M" + start + " " + r + "h" + runLen + "v1h-" + runLen + "z");
      }
    }

    const parts = [
      '<svg xmlns="http://www.w3.org/2000/svg" width="' + size + '" height="' + size + '" viewBox="0 0 ' + n + " " + n + '" preserveAspectRatio="xMidYMid meet" shape-rendering="crispEdges">'
    ];
    if (!transparent) {
      parts.push('<rect width="' + n + '" height="' + n + '" fill="' + bgColor + '"/>');
    }
    parts.push('<path fill="' + fgColor + '" d="' + pathSegments.join("") + '"/>');
    parts.push("</svg>");
    return parts.join("");
  }

  function exportSvgBlob(qr, options = {}) {
    const svg = buildSvgString(qr, options);
    return new Blob([svg], { type: "image/svg+xml;charset=utf-8" });
  }

  function encodeWebpLosslessBytes(qr, options = {}) {
    const n = qr.getModuleCount();
    const layout = computeExportLayout(n, options.targetSize);
    const { fgRgba, bgRgba } = resolvePalette(options);
    const { cellSize, size } = layout;

    const alphaIsUsed = fgRgba[3] < 255 || bgRgba[3] < 255 ? 1 : 0;
    // VP8L channel order: Green (1), Red (0), Blue (2), Alpha (3)
    const channels = [
      [bgRgba[1], fgRgba[1]],
      [bgRgba[0], fgRgba[0]],
      [bgRgba[2], fgRgba[2]],
      [bgRgba[3], fgRgba[3]]
    ];

    let bitsPerPixel = 0;
    let bgCode = 0;
    let fgCode = 0;
    for (let i = 0; i < channels.length; i++) {
      const bgVal = channels[i][0];
      const fgVal = channels[i][1];
      if (bgVal !== fgVal) {
        // RFC 9649 canonical Huffman assigns code 0 to the smaller symbol value and code 1 to the larger symbol value.
        const bgBit = bgVal < fgVal ? 0 : 1;
        const fgBit = 1 - bgBit;
        bgCode |= bgBit << bitsPerPixel;
        fgCode |= fgBit << bitsPerPixel;
        bitsPerPixel += 1;
      }
    }

    const totalBits = 128 + size * size * bitsPerPixel;
    const buf = new Uint8Array(Math.ceil(totalBits / 8) + 64);
    let bytePos = 0;
    let bitPos = 0;
    let acc = 0;

    function writeBits(val, count) {
      if (count <= 0) return;
      const mask = count === 32 ? 0xffffffff : (1 << count) - 1;
      acc |= (val & mask) << bitPos;
      bitPos += count;
      while (bitPos >= 8) {
        buf[bytePos++] = acc & 0xff;
        acc >>>= 8;
        bitPos -= 8;
      }
    }

    // VP8L header (RFC 9649)
    writeBits(0x2f, 8);
    writeBits(size - 1, 14);
    writeBits(size - 1, 14);
    writeBits(alphaIsUsed, 1);
    writeBits(0, 3); // version

    // Image stream flags: no transforms, no color cache, no meta prefix codes
    writeBits(0, 1);
    writeBits(0, 1);
    writeBits(0, 1);

    // 5 Simple Prefix Codes: Green, Red, Blue, Alpha, Distance
    for (let i = 0; i < channels.length; i++) {
      const bgVal = channels[i][0];
      const fgVal = channels[i][1];
      writeBits(1, 1); // is_simple = 1
      if (bgVal === fgVal) {
        writeBits(0, 1); // 1 symbol
        writeBits(1, 1); // 8-bit symbol
        writeBits(bgVal, 8);
      } else {
        writeBits(1, 1); // 2 symbols
        writeBits(1, 1); // first symbol is 8-bit
        writeBits(Math.min(bgVal, fgVal), 8); // smaller symbol -> code 0
        writeBits(Math.max(bgVal, fgVal), 8); // larger symbol -> code 1
      }
    }

    // Distance prefix code: 1 dummy symbol (0)
    writeBits(1, 1); // is_simple = 1
    writeBits(0, 1); // 1 symbol
    writeBits(0, 1); // 1-bit symbol
    writeBits(0, 1); // value 0

    // Pixel data: precompute 1-module-row pattern for fast emission
    if (bitsPerPixel > 0) {
      for (let r = 0; r < n; r++) {
        const rowDark = new Uint8Array(n);
        for (let col = 0; col < n; col++) {
          rowDark[col] = qr.isDark(r, col) ? 1 : 0;
        }
        for (let py = 0; py < cellSize; py++) {
          for (let col = 0; col < n; col++) {
            const code = rowDark[col] ? fgCode : bgCode;
            for (let px = 0; px < cellSize; px++) {
              acc |= code << bitPos;
              bitPos += bitsPerPixel;
              if (bitPos >= 8) {
                buf[bytePos++] = acc & 0xff;
                acc >>>= 8;
                bitPos -= 8;
              }
            }
          }
        }
      }
    }

    if (bitPos > 0) {
      buf[bytePos++] = acc & 0xff;
    }

    const vp8lLen = bytePos;
    const pad = vp8lLen & 1;
    const riffPayloadSize = 4 + 8 + vp8lLen + pad;
    const webp = new Uint8Array(8 + riffPayloadSize);

    // "RIFF"
    webp[0] = 0x52; webp[1] = 0x49; webp[2] = 0x46; webp[3] = 0x46;
    webp[4] = riffPayloadSize & 0xff;
    webp[5] = (riffPayloadSize >>> 8) & 0xff;
    webp[6] = (riffPayloadSize >>> 16) & 0xff;
    webp[7] = (riffPayloadSize >>> 24) & 0xff;
    // "WEBP"
    webp[8] = 0x57; webp[9] = 0x45; webp[10] = 0x42; webp[11] = 0x50;
    // "VP8L"
    webp[12] = 0x56; webp[13] = 0x50; webp[14] = 0x38; webp[15] = 0x4c;
    webp[16] = vp8lLen & 0xff;
    webp[17] = (vp8lLen >>> 8) & 0xff;
    webp[18] = (vp8lLen >>> 16) & 0xff;
    webp[19] = (vp8lLen >>> 24) & 0xff;
    webp.set(buf.subarray(0, vp8lLen), 20);
    // Optional RIFF even-byte padding is already 0 in Uint8Array

    return webp;
  }

  function exportWebpBlob(qr, options = {}) {
    const bytes = encodeWebpLosslessBytes(qr, options);
    return new Blob([bytes], { type: "image/webp" });
  }

  return {
    DEFAULT_FG,
    DEFAULT_BG,
    parseHexColor,
    sanitizeBaseFilename,
    createQRMatrix,
    computeExportLayout,
    renderToCanvas,
    encodePngRgbaBytes,
    exportPngRgbaBlob,
    buildSvgString,
    exportSvgBlob,
    encodeWebpLosslessBytes,
    exportWebpBlob
  };
});
