# Changelog

## 0.1.0 (2026-12-12)

- Initial release of `ai-watermark-inspector`.
- Zero-dependency `inspectContainer()` supporting PNG, JPEG, WebP, MP4/MOV, MP3, and WAV provenance headers.
- Lossless `stripContainerMetadata()` for PNG, JPEG, and WebP without pixel re-encoding.
- Deterministic `invertAlphaBlendRgba()` for inverting known semi-transparent alpha overlays on RGBA buffers.
- Node.js CLI (`inspect` and `strip`) plus browser-local GitHub Pages lab.
