# ai-watermark-inspector

Inspect C2PA Content Credentials (`JUMBF` / `caBX` / `APP11` / MP4 `uuid`), EXIF/XMP headers, and IPTC `trainedAlgorithmicMedia` AI provenance tags across **PNG, JPEG, WebP, MP4, MOV, MP3, and WAV**—and losslessly strip PNG/JPEG/WebP metadata chunks without re-encoding image pixels.

Runs identically in **Node.js (>=22)** and **modern browsers** with **zero runtime dependencies**.

**[Live Browser Provenance Lab](https://j-river.github.io/ai-watermark-inspector/)** · **[Read the Docs Manual](https://ai-watermark-inspector.readthedocs.io/)** · [3-Layer Watermark Reference](docs/provenance-layers.md) · [Sample Fixtures](samples/)

Using an AI coding assistant (Claude Desktop, Cursor, Windsurf, Antigravity)? Pair this library with **[synthid-remover-mcp](https://github.com/j-river/synthid-remover-mcp)** for local stdio MCP inspection and lossless header cleaning.

An open-source companion resource from **[SynthID Remover](https://synthid-remover.net/)**. This standalone library inspects and strips open-standard container metadata and provides deterministic RGBA reverse-alpha-blending math; it does **not** decode Google's private-key invisible SynthID watermark signal or claim to represent the cloud reconstruction pipeline deployed on the commercial website.

---

## Why Container Inspection Matters (The 3 Provenance Layers)

Generative and AI-assisted media files carry up to **three independent provenance layers**:

| Layer | Where It Lives | Survives Screenshot / Re-encode? | Tool & Workflow |
| --- | --- | --- | --- |
| **1. Container Metadata** (`C2PA` / `EXIF` / `IPTC`) | PNG `caBX`/`eXIf`/`iTXt`, JPEG `APP1`/`APP11`/`APP13`, WebP `EXIF`/`XMP `, MP4 `uuid` boxes, MP3 `ID3v2` | **No** — removed by lossless chunk stripping | `ai-watermark-inspector` CLI/SDK or [Free C2PA & EXIF Metadata Remover](https://synthid-remover.net/c2pa-metadata-remover) |
| **2. Visible Corner Overlay** | Alpha-composited semi-transparent star/badge in bottom-right corner pixels (e.g. Google Gemini images) | **Yes** — baked into visible corner pixels | `invertAlphaBlendRgba()` or [Free Gemini Watermark Remover](https://synthid-remover.net/gemini-watermark-remover) |
| **3. Invisible Signal Watermark (`SynthID`)** | Imperceptible pixel-frequency, 2D audio spectrogram, or 3D video spacetime modulation | **Yes** — survives screenshots, cropping, and standard re-encoding | Verify via [Free SynthID & C2PA Detector](https://synthid-remover.net/synthid-detector) · Clean via [SynthID Remover](https://synthid-remover.net/) ([Audio](https://synthid-remover.net/audio-synthid-remover) · [Video](https://synthid-remover.net/video-synthid-remover)) |

Social platforms such as Instagram (*"AI Info"*) and TikTok (*"AI-generated"*) rely heavily on **Layer 1** (`C2PA` JUMBF manifests and IPTC `DigitalSourceType` tags) during upload ingestion, whereas Google's official detector reads **Layer 3** (`SynthID`).

---

## Quick Start (Run from GitHub or CLI)

Requires **Node.js 22+**. Zero runtime npm dependencies, native bindings, or API keys required.

```sh
git clone https://github.com/j-river/ai-watermark-inspector.git
cd ai-watermark-inspector
npm test

# Inspect container chunks and AI vendor claims
node src/cli.js inspect samples/c2pa-demo.png
node src/cli.js inspect samples/c2pa-demo.png --json

# Losslessly strip C2PA/EXIF/XMP/IPTC metadata to a new file (0 pixel generation loss)
node src/cli.js strip samples/c2pa-demo.png --out cleaned.png
```

`strip` always writes to a **new** `--out` path and refuses to overwrite the input file in place.

---

## JavaScript / TypeScript ES Module API

```js
import {
  inspectContainer,
  stripContainerMetadata,
  invertAlphaBlendRgba,
} from "ai-watermark-inspector";

// 1. Inspect raw container bytes (Uint8Array or ArrayBuffer)
const report = inspectContainer(fileBytes);
console.log({
  format: report.format,
  hasC2pa: report.hasC2pa,
  hasIptcAiTag: report.hasIptcAiTag,
  detectedVendors: report.detectedVendors,
  chunks: report.chunks,
});

// 2. Losslessly strip PNG, JPEG, or WebP metadata chunks (zero pixel re-encoding)
if (report.canStripLosslessly && report.hasAnyProvenanceHeader) {
  const cleaned = stripContainerMetadata(fileBytes);
  console.log(`Removed ${cleaned.removedChunks.join(", ")} (-${cleaned.bytesRemoved} bytes)`);
}

// 3. Deterministically invert a known semi-transparent corner alpha overlay on RGBA pixels
const restored = invertAlphaBlendRgba(rgbaBuffer, width, height, alphaMask, {
  x: width - 48 - 96,
  y: height - 48 - 96,
  width: 48,
  height: 48,
  overlayRgb: [255, 255, 255],
});
```

TypeScript declarations ship directly alongside the source in `src/index.d.ts`.

---

## Supported Formats

| Format | `inspectContainer()` | `stripContainerMetadata()` | Inspected Provenance Structures |
| --- | --- | --- | --- |
| **PNG** | Yes | Yes (lossless chunk drop) | `IHDR`, `caBX` (C2PA), `eXIf`, `iTXt`/`tEXt`/`zTXt` (XMP/IPTC) |
| **JPEG** | Yes | Yes (lossless `APPn` drop) | `SOF0`/`SOF2`, `APP1` (EXIF/XMP), `APP11` (JUMBF/C2PA), `APP13` (IPTC), `COM` |
| **WebP** | Yes | Yes (lossless RIFF rebuild + `VP8X` flag clear) | `VP8X`/`VP8 `/`VP8L`, `EXIF`, `XMP `, `C2PA` |
| **MP4 / MOV** | Yes | Inspect-only | `ftyp`, C2PA JUMBF `uuid` (`d8fec3d6-1b0e-483c-9297-5828877ec481`), `moov`/`udta`/`meta` |
| **MP3** | Yes | Inspect-only | `ID3v2` tag frames and embedded XMP/C2PA strings |
| **WAV** | Yes | Inspect-only | `RIFF/WAVE` `LIST`, `iXML`, `c2pa`, `ID3 ` chunks |

---

## Further Technical Reading

- [Technical Guides & Empirical Benchmarks on SynthID vs. C2PA](https://synthid-remover.net/guides)
- [C2PA Specification (Coalition for Content Provenance and Authenticity)](https://c2pa.org/specifications/specifications/2.1/specs/C2PA_Specification.html)
- [IPTC Digital Source Type Vocabulary (`trainedAlgorithmicMedia`)](https://cv.iptc.org/newscodes/digitalsourcetype/)

## License

[MIT](LICENSE)
