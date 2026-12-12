# JavaScript & TypeScript API Reference

`ai-watermark-inspector` ships as a standard ES module (`"type": "module"`) with bundled TypeScript declarations (`src/index.d.ts`) and zero external dependencies. All functions operate synchronously on in-memory `Uint8Array` or `ArrayBuffer` instances, making them safe for Node.js, browsers, Web Workers, and edge runtimes.

---

## `inspectContainer(input)`

Parses container chunks and scans metadata headers for C2PA manifests, EXIF/XMP segments, IPTC AI source declarations, and known AI generator signatures.

### Signature

```typescript
export function inspectContainer(
  input: Uint8Array | ArrayBuffer,
): ContainerInspectionReport;

export type MediaFormat =
  | "png"
  | "jpeg"
  | "webp"
  | "mp4"
  | "mov"
  | "mp3"
  | "wav"
  | "unknown";

export interface ContainerChunk {
  id: string;
  byteLength: number;
  removable: boolean;
}

export interface ContainerInspectionReport {
  format: MediaFormat;
  mime: string;
  byteLength: number;
  dimensions: { width: number; height: number } | null;
  hasC2pa: boolean;
  hasExif: boolean;
  hasXmp: boolean;
  hasIptcAiTag: boolean;
  hasAnyProvenanceHeader: boolean;
  detectedVendors: string[];
  chunks: ContainerChunk[];
  canStripLosslessly: boolean;
  socialAutoLabelLikely: boolean;
  invisibleWatermarkNote: string;
}
```

### Behavior Notes

- Never mutates the `input` buffer.
- Returns `format: "unknown"` smoothly if arbitrary bytes do not match a supported media header (only throws `TypeError` if `input` is neither a `Uint8Array` nor an `ArrayBuffer`).
- Sets `socialAutoLabelLikely: true` whenever `hasC2pa` or `hasIptcAiTag` is detected, matching upload auto-labeling triggers used by Instagram and TikTok.

### Browser File Input Example

```javascript
import { inspectContainer } from "ai-watermark-inspector";

fileInput.addEventListener("change", async (event) => {
  const file = event.target.files?.[0];
  if (!file) return;

  const buffer = await file.arrayBuffer();
  const report = inspectContainer(buffer);

  console.table(report.chunks);
  console.log("C2PA detected:", report.hasC2pa);
  console.log("Vendors:", report.detectedVendors);
});
```

---

## `stripContainerMetadata(input)`

Rebuilds a **PNG**, **JPEG**, or **WebP** container without provenance metadata chunks while keeping all compressed pixel data bit-for-bit identical.

### Signature

```typescript
export function stripContainerMetadata(
  input: Uint8Array | ArrayBuffer,
): StripMetadataResult;

export interface StripMetadataResult {
  format: "png" | "jpeg" | "webp";
  mime: string;
  bytes: Uint8Array;
  removedChunks: string[];
  bytesRemoved: number;
}
```

### Format-Specific Guarantees

- **PNG**: Retains critical color/rendering chunks (`IHDR`, `PLTE`, `tRNS`, `IDAT`, `IEND`, `gAMA`, `cHRM`, `sRGB`, `iCCP`, `pHYs`) while dropping `caBX`, `eXIf`, `tEXt`, `iTXt`, and `zTXt`.
- **JPEG**: Retains quantization, Huffman, color profile (`APP2` `ICC_PROFILE`), and scan entropy segments while dropping `APP1` (EXIF/XMP), `APP11` (C2PA JUMBF), `APP13` (IPTC), and `COM`.
- **WebP**: Removes `EXIF`, `XMP `, and `C2PA` RIFF chunks, updates the 32-bit RIFF container payload length, and clears the EXIF (`0x08`) and XMP (`0x04`) feature flags inside `VP8X` so strict decoders validate the output cleanly.
- Throws an `Error` if called on inspect-only formats (`mp4`, `mov`, `mp3`, `wav`, `unknown`). Check `report.canStripLosslessly` first when handling arbitrary user uploads.

### Browser Download Blob Example

```javascript
import {
  inspectContainer,
  stripContainerMetadata,
} from "ai-watermark-inspector";

function cleanImageInBrowser(arrayBuffer) {
  const report = inspectContainer(arrayBuffer);
  if (!report.canStripLosslessly) {
    throw new Error(`Lossless stripping is not supported for ${report.format}`);
  }
  const cleaned = stripContainerMetadata(arrayBuffer);
  return new Blob([cleaned.bytes], { type: cleaned.mime });
}
```

Prefer an instant browser UI without writing code? Use the [Free C2PA & EXIF Metadata Remover](https://synthid-remover.net/c2pa-metadata-remover).

---

## `invertAlphaBlendRgba(rgba, width, height, alphaMap, rect)`

Analytically restores pixels underneath a known semi-transparent overlay inside a target rectangle of an 8-bit `RGBA` pixel buffer (`length === width * height * 4`).

### Signature

```typescript
export function invertAlphaBlendRgba(
  rgba: Uint8Array,
  width: number,
  height: number,
  alphaMap: Float32Array | Uint8Array | number[],
  rect: AlphaInvertRect,
): AlphaInvertResult;

export interface AlphaInvertRect {
  x: number;
  y: number;
  width: number;
  height: number;
  /** Defaults to [255, 255, 255] (white emblem) */
  overlayRgb?: [number, number, number];
  /** Upper clamp for alpha stability; defaults to 0.98 */
  maxAlpha?: number;
}

export interface AlphaInvertResult {
  rgba: Uint8Array;
  width: number;
  height: number;
  modifiedPixels: number;
}
```

### Parameters & Alpha Scaling

- **`rgba`**: Raw `Uint8Array` or `Uint8ClampedArray` (e.g., `ImageData.data` from an HTML `<canvas>`). Returns a new `Uint8Array` copy without mutating the input buffer.
- **`alphaMap`**: Row-major opacity mask of length `rect.width * rect.height`.
  - `Uint8Array` values (`0..255`) are automatically normalized via `v / 255`.
  - `Float32Array` or `number[]` values in `[0.0, 1.0]` are used directly (values `> 1.0` are divided by `255`).
- **`maxAlpha`**: Prevents division-by-zero noise amplification on nearly opaque pixels (`default: 0.98`, clamped to `[0.01, 0.995]`).

### HTML `<canvas>` Integration Example

```javascript
import { invertAlphaBlendRgba } from "ai-watermark-inspector";

function restoreCanvasCorner(ctx, canvasWidth, canvasHeight, alphaMask48) {
  const imageData = ctx.getImageData(0, 0, canvasWidth, canvasHeight);
  const restored = invertAlphaBlendRgba(
    new Uint8Array(imageData.data.buffer),
    canvasWidth,
    canvasHeight,
    alphaMask48,
    {
      x: canvasWidth - 48 - 32,
      y: canvasHeight - 48 - 32,
      width: 48,
      height: 48,
      overlayRgb: [255, 255, 255],
    },
  );
  const nextImageData = new ImageData(
    new Uint8ClampedArray(restored.rgba),
    canvasWidth,
    canvasHeight,
  );
  ctx.putImageData(nextImageData, 0, 0);
}
```
