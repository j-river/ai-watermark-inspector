# Understanding the 3 AI Provenance & Watermark Layers

Digital files produced or retouched with generative AI tools can carry provenance signals at three completely different technical layers:

## Layer 1 — Container Metadata (`C2PA`, `EXIF`, `XMP`, `IPTC`)
Stored as discrete byte segments outside the compressed media stream:
- **PNG**: `caBX` (C2PA JUMBF manifest), `eXIf`, `iTXt` / `tEXt` / `zTXt` (Adobe XMP & software strings).
- **JPEG**: `APP1` (EXIF & XMP), `APP11` (JPEG XT / JUMBF C2PA manifest), `APP13` (Photoshop IRB / IPTC `DigitalSourceType` such as `trainedAlgorithmicMedia`).
- **WebP**: `EXIF`, `XMP `, and `C2PA` RIFF chunks (plus feature bits in `VP8X`).
- **MP4 / MOV**: ISO BMFF `uuid` box `d8fec3d6-1b0e-483c-9297-5828877ec481` (C2PA JUMBF) and `moov/udta/meta` atoms.
- **MP3 / WAV**: `ID3v2` frames and RIFF `iXML` / `c2pa` / `LIST` chunks.

Because Layer 1 sits outside compressed pixel data, `stripContainerMetadata()` removes it from PNG, JPEG, and WebP files with **zero pixel re-encoding**.

## Layer 2 — Visible Alpha-Composited Corner Overlays
Some generators composite a semi-transparent white emblem onto the bottom-right corner using standard alpha blending:

```
blended = alpha * 255 + (1 - alpha) * original
```

When the exact per-pixel `alpha` matte is known, `invertAlphaBlendRgba()` recovers the underlying pixel values analytically without generative inpainting blur:

```
original = clamp(round((blended - alpha * 255) / (1 - alpha)), 0, 255)
```

For an instant zero-upload browser tool supporting standard Gemini corner sizes, see the [Free Gemini Watermark Remover](https://synthid-remover.net/gemini-watermark-remover).

## Layer 3 — Invisible Signal-Level Watermarks (`SynthID`)
Google DeepMind's **SynthID** embeds statistical watermark energy directly into:
- **Images**: spatial/frequency-domain pixel representations (Imagen, Gemini / Nano Banana).
- **Audio**: 2D time-frequency spectrograms (Lyria, NotebookLM Audio Overviews).
- **Video**: 3D spatial-temporal video frames plus the synchronized audio track (Google Veo).

Because SynthID decoding keys are private to Google DeepMind, third-party binary parsers cannot directly decode SynthID bit payloads, and simple metadata stripping or screenshotting leaves SynthID intact. Verify files via the [Free SynthID & C2PA Detector](https://synthid-remover.net/synthid-detector) and see [SynthID Remover](https://synthid-remover.net/) for full multimodal signal cleaning.
