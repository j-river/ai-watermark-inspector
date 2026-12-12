# CLI & CI/CD Recipes

`ai-watermark-inspector` includes a zero-dependency command-line tool (`ai-watermark-inspector`) for inspecting provenance chunks in local media assets, scripting batch cleanups, and gating CI pipelines.

---

## Command Reference

### `inspect` — Human-Readable or JSON Provenance Report

```bash
# Human-readable terminal summary
npx ai-watermark-inspector inspect ./asset.jpg

# Machine-readable JSON output for jq / CI pipelines
npx ai-watermark-inspector inspect ./asset.jpg --json
```

Example `--json` output:

```json
{
  "format": "png",
  "mime": "image/png",
  "byteLength": 1452,
  "dimensions": {
    "width": 64,
    "height": 64
  },
  "hasC2pa": true,
  "hasExif": false,
  "hasXmp": true,
  "hasIptcAiTag": true,
  "hasAnyProvenanceHeader": true,
  "detectedVendors": [
    "Google AI"
  ],
  "chunks": [
    { "id": "IHDR", "byteLength": 13, "removable": false },
    { "id": "caBX", "byteLength": 124, "removable": true },
    { "id": "iTXt", "byteLength": 186, "removable": true },
    { "id": "IDAT", "byteLength": 980, "removable": false },
    { "id": "IEND", "byteLength": 0, "removable": false }
  ],
  "canStripLosslessly": true,
  "socialAutoLabelLikely": true,
  "invisibleWatermarkNote": "Container inspection covers C2PA/EXIF/XMP/IPTC headers only..."
}
```

### `strip` — Lossless Container Metadata Removal

```bash
npx ai-watermark-inspector strip ./input.png --out ./output.clean.png
npx ai-watermark-inspector strip ./input.jpg --out ./output.clean.jpg --json
```

!!! important "Non-Destructive File Safety"
    `strip` **always** requires an explicit `--out <output-file>` path and checks `path.resolve()` to ensure the destination is different from the source file. It never modifies or overwrites your original media file in place.

---

## Batch Shell Recipes

### Audit All Media Files in a Folder with `jq`

Find every image, audio, or video file in `./assets` that carries C2PA manifests or IPTC AI tags:

```bash
for file in ./assets/*.{png,jpg,jpeg,webp,mp4,mov,mp3,wav}; do
  [ -e "$file" ] || continue
  npx --yes ai-watermark-inspector inspect "$file" --json \
    | jq -r --arg f "$file" 'select(.hasAnyProvenanceHeader) | "\($f): C2PA=\(.hasC2pa) IPTC=\(.hasIptcAiTag) vendors=\(.detectedVendors | join(","))"'
done
```

### Batch-Clean a Marketing Asset Directory Losslessly

Strip C2PA, EXIF, XMP, and IPTC chunks from all PNG, JPEG, and WebP images into a `./dist-clean` directory without re-compressing pixels:

```bash
mkdir -p ./dist-clean
for img in ./raw-images/*.{png,jpg,jpeg,webp}; do
  [ -e "$img" ] || continue
  base="$(basename "$img")"
  npx --yes ai-watermark-inspector strip "$img" --out "./dist-clean/$base"
done
```

---

## GitHub Actions Asset Audit Example

Use `ai-watermark-inspector` in pull request checks to detect unexpected EXIF GPS/camera leaks or C2PA headers in committed static assets:

```yaml
name: Audit Static Media Headers
on:
  pull_request:
    paths:
      - "public/**"

jobs:
  inspect-media:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: actions/setup-node@v4
        with:
          node-version: 22
      - name: Check committed images for residual metadata headers
        run: |
          shopt -s globstar nullglob
          for f in public/**/*.{png,jpg,jpeg,webp}; do
            has_meta=$(npx --yes ai-watermark-inspector inspect "$f" --json | jq -r '.hasAnyProvenanceHeader')
            if [ "$has_meta" = "true" ]; then
              echo "::warning file=$f::Container metadata (C2PA/EXIF/XMP/IPTC) present in $f"
            fi
          done
```

---

## AI Coding Agent Integration (MCP)

If you want Claude Desktop, Cursor, Windsurf, or Cline to inspect media files or strip image headers directly during agentic workflows, use the companion MCP server **[`synthid-remover-mcp`](https://github.com/j-river/synthid-remover-mcp)**:

```json
{
  "mcpServers": {
    "synthid-remover": {
      "command": "npx",
      "args": ["-y", "synthid-remover-mcp@0.1.0"]
    }
  }
}
```

For invisible signal-level SynthID verification and multimodal removal beyond container headers, visit **[SynthID Remover](https://synthid-remover.net/)** or follow the **[How to Remove SynthID Walkthrough](https://synthid-remover.net/how-to-remove-synthid)**.
