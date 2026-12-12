# ai-watermark-inspector

**Zero-dependency binary C2PA, EXIF, XMP, and IPTC AI provenance inspector, lossless metadata stripper, and analytical corner alpha-overlay inverter for Node.js (`>= 22`) and modern browsers.**

- **npm Package**: [`ai-watermark-inspector`](https://www.npmjs.com/package/ai-watermark-inspector)
- **GitHub Repository**: [`j-river/ai-watermark-inspector`](https://github.com/j-river/ai-watermark-inspector)
- **Interactive Browser Lab**: [Live Zero-Upload Provenance Lab](https://j-river.github.io/ai-watermark-inspector/)
- **Companion MCP Server**: [`synthid-remover-mcp`](https://github.com/j-river/synthid-remover-mcp) (for Claude Desktop, Cursor, Windsurf, Cline, and Antigravity)
- **Multimodal Web Suite**: [SynthID Remover](https://synthid-remover.net/)

!!! note "Scope & Technical Boundary"
    `ai-watermark-inspector` is an open-source companion library maintained by the [SynthID Remover](https://synthid-remover.net/) engineering team. It inspects and losslessly strips **open-standard binary container metadata** (`C2PA JUMBF`, `EXIF`, `XMP`, `IPTC`, `ID3v2`, MP4 `uuid`) and provides deterministic RGBA reverse-alpha-blending math. It does **not** decode Google DeepMind's private-key invisible SynthID watermark bitstreams; for invisible pixel-level, audio, or video SynthID workflows, use the [Free SynthID & C2PA Detector](https://synthid-remover.net/synthid-detector) and [SynthID Remover](https://synthid-remover.net/).

---

## Key Capabilities

1. **Multi-Format Binary Container Inspection (`inspectContainer`)**
   Parses raw `Uint8Array` or `ArrayBuffer` bytes across **PNG, JPEG, WebP, MP4, MOV, MP3, and WAV** without external binaries (`exiftool`, `ffmpeg`) or native C++ addons. Detects C2PA manifests, EXIF/XMP segments, IPTC `trainedAlgorithmicMedia` tags, and AI vendor signatures.
2. **Zero-Generation-Loss Metadata Stripping (`stripContainerMetadata`)**
   Drops non-essential provenance chunks (`caBX`, `eXIf`, `iTXt`, `APP1`, `APP11`, `APP13`, WebP `EXIF`/`XMP `/`C2PA`) directly at the container level while keeping compressed image bitstreams untouched—preserving 100% of original pixel values.
3. **Analytical Reverse Alpha Blending (`invertAlphaBlendRgba`)**
   Inverts known semi-transparent corner overlays mathematically (`original = (blended - α · overlay) / (1 - α)`) on raw RGBA pixel buffers without generative inpainting blur.
4. **Isomorphic Zero-Dependency Runtime**
   Runs identically in Node.js 22+, Cloudflare Workers, Deno, Bun, and browser `<script type="module">` contexts with **0 runtime npm dependencies**.

---

## Installation & 30-Second Quick Start

### Install via npm

```bash
npm install ai-watermark-inspector
```

Or run the CLI directly without global installation:

```bash
npx ai-watermark-inspector inspect ./photo.jpg
npx ai-watermark-inspector strip ./photo.jpg --out ./photo.clean.jpg
```

### Inspect & Clean in JavaScript / TypeScript

```javascript
import { readFile, writeFile } from "node:fs/promises";
import {
  inspectContainer,
  stripContainerMetadata,
} from "ai-watermark-inspector";

const rawBytes = new Uint8Array(await readFile("./sample.png"));
const report = inspectContainer(rawBytes);

console.log({
  format: report.format,
  dimensions: report.dimensions,
  hasC2pa: report.hasC2pa,
  hasIptcAiTag: report.hasIptcAiTag,
  detectedVendors: report.detectedVendors,
  socialAutoLabelLikely: report.socialAutoLabelLikely,
});

if (report.canStripLosslessly && report.hasAnyProvenanceHeader) {
  const result = stripContainerMetadata(rawBytes);
  await writeFile("./sample.clean.png", result.bytes);
  console.log(
    `Stripped ${result.removedChunks.join(", ")} (-${result.bytesRemoved} bytes)`,
  );
}
```

---

## Choosing the Right Tool for Each Watermark Layer

Generative media files frequently combine **up to three independent provenance mechanisms**. Stripping container headers alone only addresses Layer 1:

| Watermark Layer | Storage Location | Survives Screenshot? | Open-Source / Free Local Tool | Multimodal Cloud Tool |
| --- | --- | --- | --- | --- |
| **Layer 1: Container Metadata** (`C2PA`, `EXIF`, `XMP`, `IPTC`) | PNG `caBX`/`iTXt`, JPEG `APP1`/`APP11`/`APP13`, WebP RIFF chunks, MP4 `uuid` | **No** | `stripContainerMetadata()` or [Free C2PA Metadata Remover](https://synthid-remover.net/c2pa-metadata-remover) | Automatically stripped during [SynthID Remover](https://synthid-remover.net/) processing |
| **Layer 2: Visible Corner Emblem** | Bottom-right alpha-blended pixels (e.g., Gemini sparkle) | **Yes** | `invertAlphaBlendRgba()` or [Free Gemini Watermark Remover](https://synthid-remover.net/gemini-watermark-remover) | Automatically cleaned on image outputs |
| **Layer 3: Invisible Signal (`SynthID`)** | Pixel frequencies, 2D audio spectrograms, 3D video spacetime | **Yes** | Inspect headers & verify via [Free SynthID & C2PA Detector](https://synthid-remover.net/synthid-detector) | [Image](https://synthid-remover.net/) · [Audio](https://synthid-remover.net/audio-synthid-remover) · [Video](https://synthid-remover.net/video-synthid-remover) |

---

## Next Steps

- Read the **[3-Layer AI Provenance Architecture](provenance-layers.md)** to understand how C2PA JUMBF boxes, IPTC tags, alpha overlays, and SynthID signals interact.
- Explore full TypeScript types and browser `<canvas>` integration in the **[JavaScript & TypeScript API Reference](api-reference.md)**.
- Automate batch inspection and CI checks with **[CLI & CI/CD Recipes](cli-guide.md)**.
- Check supported chunk markers and platform ingestion rules in the **[Format & Platform Matrix](format-matrix.md)**.
