# Container Format & Platform Compatibility Matrix

This reference documents the exact binary container structures parsed by `ai-watermark-inspector` alongside how major AI generators and social platforms handle provenance layers.

---

## Binary Container Support Matrix

| Container Format | Magic Signature | `inspectContainer()` | `stripContainerMetadata()` | Inspected Chunk / Box Identifiers | Preserved Core Streams on Strip |
| --- | --- | --- | --- | --- | --- |
| **PNG** | `89 50 4E 47 0D 0A 1A 0A` | Yes | **Yes (Lossless)** | `caBX` (C2PA), `eXIf` (EXIF), `iTXt` / `tEXt` / `zTXt` (XMP & text tags) | `IHDR`, `PLTE`, `tRNS`, `gAMA`, `cHRM`, `sRGB`, `iCCP`, `pHYs`, `IDAT`, `IEND` |
| **JPEG** | `FF D8 ... FF D9` | Yes | **Yes (Lossless)** | `APP1` (`Exif` & `XMP`), `APP11` (`JP` JUMBF / C2PA), `APP13` (`Photoshop 3.0` / IPTC), `COM` | `SOI`, `APP0` (`JFIF`), `APP2` (`ICC_PROFILE`), `DQT`, `DHT`, `SOFn`, `SOS` entropy data, `EOI` |
| **WebP** | `RIFF....WEBP` | Yes | **Yes (Lossless)** | `EXIF`, `XMP `, `C2PA` RIFF chunks + `VP8X` metadata flag bits | `VP8 `, `VP8L`, `VP8X` (with EXIF/XMP bits cleared), `ICCP`, `ALPH`, `ANIM`, `ANMF` |
| **MP4 / MOV** | `....ftyp` (ISO BMFF) | Yes | Inspect-only | C2PA JUMBF `uuid` (`d8fec3d6-1b0e-483c-9297-5828877ec481`), `moov`, `udta`, `meta` | N/A (inspect-only) |
| **MP3** | `ID3` or MPEG sync `FF FB/F3/F2` | Yes | Inspect-only | `ID3v2` header & tag frames containing XMP, C2PA, or generator strings | N/A (inspect-only) |
| **WAV** | `RIFF....WAVE` | Yes | Inspect-only | `LIST`, `iXML`, `c2pa`, `ID3 ` RIFF chunks | N/A (inspect-only) |

---

## AI Generator Provenance Matrix

Different generative AI models write different combinations of container headers, visible badges, and invisible signal watermarks:

| AI Generator / Modality | Layer 1: C2PA / IPTC Container Tags | Layer 2: Visible Corner Badge | Layer 3: Invisible Signal Watermark | Recommended Inspection & Cleaning Path |
| --- | --- | --- | --- | --- |
| **Google Gemini / Nano Banana (Image)** | Often embeds C2PA + IPTC `trainedAlgorithmicMedia` | Semi-transparent sparkle in bottom-right corner | **Google SynthID (Image)** | Inspect via [Free SynthID Detector](https://synthid-remover.net/synthid-detector); corner-only via [Gemini Watermark Remover](https://synthid-remover.net/gemini-watermark-remover); full clean via [SynthID Remover](https://synthid-remover.net/) |
| **Google Imagen (API / Vertex)** | Configurable C2PA / IPTC headers | None by default | **Google SynthID (Image)** | [SynthID Remover](https://synthid-remover.net/) |
| **Google Veo (Video)** | MP4 C2PA `uuid` box (platform-dependent) | Platform-dependent | **Google SynthID (3D Video + Audio)** | Inspect MP4 `uuid` with `inspectContainer()`; full clean via [Video SynthID Remover](https://synthid-remover.net/video-synthid-remover) |
| **Google Lyria / NotebookLM (Audio)** | Optional `ID3v2` / RIFF tags | N/A | **Google SynthID (2D Spectrogram)** | [Audio SynthID Remover](https://synthid-remover.net/audio-synthid-remover) |
| **OpenAI ChatGPT / GPT Image** | C2PA JUMBF manifest (`APP11` / `caBX`) | None | Platform provenance checks | Strip C2PA losslessly via `stripContainerMetadata()` or [Free C2PA Metadata Remover](https://synthid-remover.net/c2pa-metadata-remover) |
| **Adobe Firefly / Generative Fill** | C2PA Content Credentials + XMP history | None | C2PA cloud manifest lookup | `stripContainerMetadata()` or [Free C2PA Metadata Remover](https://synthid-remover.net/c2pa-metadata-remover) |

---

## Social Platform Auto-Label Behavior

| Platform & Badge Name | Primary Upload Trigger | Can You Toggle It Off After Publishing? | Pre-Upload Preparation |
| --- | --- | --- | --- |
| **Instagram / Threads** (*"AI Info"*) | Layer 1 C2PA manifest (`APP11`/`caBX`) and IPTC `DigitalSourceType` (`APP13`) | **No** — Meta locks the label onto the published post once detected at ingest | Strip Layer 1 headers before upload; see [Instagram AI Info Cleaner](https://synthid-remover.net/remove-ai-info-instagram) |
| **TikTok** (*"AI-generated"*) | Layer 1 C2PA `uuid` box in MP4/MOV and C2PA manifests in carousel images | **No** — automated C2PA labels cannot be removed post-upload | Verify & clean prior to upload; see [TikTok AI Label Cleaner](https://synthid-remover.net/remove-ai-label-tiktok) |
| **Google SynthID Verification Portals** | Layer 3 invisible pixel, spectrogram, or spacetime SynthID signal | N/A (file-level verification) | Verify with [Free SynthID & C2PA Detector](https://synthid-remover.net/synthid-detector) and clean via [SynthID Remover](https://synthid-remover.net/) |

---

## Further Reading & Specifications

- [C2PA Content Credentials Technical Specification v2.1](https://c2pa.org/specifications/specifications/2.1/specs/C2PA_Specification.html)
- [IPTC Digital Source Type Controlled Vocabulary](https://cv.iptc.org/newscodes/digitalsourcetype/)
- [SynthID & C2PA Empirical Technical Guides](https://synthid-remover.net/guides)
