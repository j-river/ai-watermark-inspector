# 3-Layer AI Provenance & Watermark Architecture

Modern generative AI images, audio tracks, and video clips rarely rely on a single watermark. Instead, major vendors (Google, OpenAI, Adobe, Meta, Microsoft) layer **three distinct technical mechanisms** so provenance survives both casual file transfers and platform re-compression.

Understanding which layer triggers a specific detector or social media badge prevents common debugging mistakes—such as stripping EXIF tags when an invisible pixel signal is present, or re-encoding a JPEG at low quality when lossless chunk removal would have sufficed.

---

## Layer 1 — Container Metadata (`C2PA JUMBF`, `EXIF`, `XMP`, `IPTC`)

Layer 1 stores structured cryptographic manifests and editorial declarations in discrete binary segments **outside** the compressed media payload:

- **PNG (ISO/IEC 15948)**:
  - `caBX`: Dedicated C2PA Content Credentials JUMBF box chunk.
  - `eXIf`: Raw EXIF TIFF header tags (`Software`, `ImageDescription`, `UserComment`).
  - `iTXt` / `tEXt` / `zTXt`: UTF-8 or Latin-1 text chunks carrying `XML:com.adobe.xmp`, `DigitalSourceType`, or generator parameter blocks.
- **JPEG (ISO/IEC 10918-1 / JPEG XT)**:
  - `APP1` (`0xFFE1`): Standard `Exif\0\0` directory and `http://ns.adobe.com/xap/1.0/` XMP packets (`c2pa:manifest`, `dcterms:provenance`).
  - `APP11` (`0xFFEB`): JPEG XT `JP` box segments carrying multi-part **JUMBF (`jumb` / `c2pa`)** cryptographic claim stores.
  - `APP13` (`0xFFED`): Photoshop Image Resource Blocks (`Photoshop 3.0\0` / `8BIM`) containing **IPTC IIM** datasets, notably `DigitalSourceType` (`trainedAlgorithmicMedia` or `compositeWithTrainedAlgorithmicMedia`).
- **WebP (RIFF Container)**:
  - Extended RIFF chunks `EXIF`, `XMP `, and `C2PA` appended after `VP8 ` / `VP8L` image data, flagged by bitmasks in the `VP8X` extended header chunk.
- **MP4 / QuickTime MOV (ISO BMFF)**:
  - Top-level `uuid` box with the C2PA JUMBF UUID `d8fec3d6-1b0e-483c-9297-5828877ec481`, alongside `moov/udta/meta` atoms.
- **MP3 & WAV Audio**:
  - MP3 `ID3v2` frames (`TXXX`, `COMM`, `PRIV`) and WAV RIFF chunks (`iXML`, `c2pa`, `LIST/INFO`, `ID3 `).

### How Social Platforms Use Layer 1

Automated ingestion scanners on major social networks inspect Layer 1 headers at upload time:

- **Instagram / Facebook / Threads (*"AI Info"* badge)**: Automatically attaches an irreversible badge when upload scanners detect C2PA manifests or IPTC `trainedAlgorithmicMedia` / `compositeWithTrainedAlgorithmicMedia` tags. See the [Instagram AI Info workflow guide](https://synthid-remover.net/remove-ai-info-instagram).
- **TikTok (*"AI-generated"* label)**: Parses C2PA Content Credentials in MP4 `uuid` boxes and image `APP11`/`caBX` manifests during video and photo-carousel publishing. See the [TikTok AI Label workflow guide](https://synthid-remover.net/remove-ai-label-tiktok).

Because Layer 1 sits outside compressed pixel data, `stripContainerMetadata()` (and the zero-upload [Free C2PA & EXIF Metadata Remover](https://synthid-remover.net/c2pa-metadata-remover)) removes these chunks from PNG, JPEG, and WebP files with **zero pixel re-encoding (`PSNR = ∞`)**.

---

## Layer 2 — Visible Alpha-Composited Corner Overlays

Consumer-facing AI interfaces (such as Google Gemini image exports) frequently stamp a semi-transparent white emblem in the bottom-right corner using standard Porter-Duff `source-over` alpha compositing:

```text
blended(x, y) = alpha(x, y) * overlay + (1 - alpha(x, y)) * original(x, y)
```

Where:

- `alpha(x, y)` in `[0, 1]` is the normalized per-pixel opacity of the corner badge,
- `overlay = (255, 255, 255)` for a pure white emblem,
- `original(x, y)` is the underlying RGB pixel value prior to stamping.

### Analytical Inversion vs. Inpainting

Traditional patch-based or diffusion inpainting hallucinates replacement textures, often smearing fine typography, UI borders, or hair strands in the bottom-right corner. Whenever `alpha(x, y) < 1` and the badge geometry is deterministic, the exact pre-composite pixel value can be recovered algebraically:

```text
original(x, y) = clamp(round((blended(x, y) - alpha(x, y) * overlay) / (1 - alpha(x, y))), 0, 255)
```

`invertAlphaBlendRgba()` implements this exact analytical inversion with configurable `maxAlpha` clamping for numerical stability. For ready-to-use browser restoration with calibrated Gemini corner geometries, try the [Free Gemini Watermark Remover](https://synthid-remover.net/gemini-watermark-remover).

---

## Layer 3 — Invisible Signal-Level Watermarks (`SynthID`)

Google DeepMind's **SynthID** embeds statistical watermark energy directly inside the perceptual media signal itself:

- **Images** (Imagen, Gemini / Nano Banana): Distributed across spatial and frequency-domain pixel representations so the signal survives cropping, color grading, JPEG re-compression, and screenshots.
- **Audio** (Lyria, NotebookLM Audio Overviews): Embedded across 2D time-frequency spectrograms so MP3/AAC transcoding and sample-rate conversion preserve detection.
- **Video** (Google Veo): Embedded across 3D spatial-temporal video frames as well as the synchronized audio track.

!!! warning "Why Metadata Strippers Cannot Remove SynthID"
    Because SynthID modifies pixel values, audio waveforms, and video frames directly—and its verification keys remain private to Google DeepMind—lossless header stripping (`Layer 1`) and corner alpha inversion (`Layer 2`) leave `Layer 3` intact.

### Practical Verification & Cleaning Workflow

1. **Inspect Layer 1 locally** with `ai-watermark-inspector` (CLI, SDK, [MCP server](https://github.com/j-river/synthid-remover-mcp), or the [Free SynthID & C2PA Detector](https://synthid-remover.net/synthid-detector)) to see whether C2PA/IPTC metadata is also present.
2. **Clean Multimodal Layer 3 Signals** when full invisible watermark removal is required:
   - Images: [SynthID Remover](https://synthid-remover.net/)
   - Audio tracks: [Audio SynthID Remover](https://synthid-remover.net/audio-synthid-remover)
   - Video clips: [Video SynthID Remover](https://synthid-remover.net/video-synthid-remover)
3. **Read Empirical Benchmarks**: Explore test methodology and format edge cases in the [SynthID & C2PA Technical Guides](https://synthid-remover.net/guides).
